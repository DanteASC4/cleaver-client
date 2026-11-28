use std::pin::Pin;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use thiserror::Error;
use tokio::io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt};

#[cfg(windows)]
use tokio::net::windows::named_pipe::ClientOptions;
#[cfg(unix)]
use tokio::net::UnixStream;

#[cfg(windows)]
const PIPE_NAME: &str = r"\\.\pipe\cleaver-core";
const MAX_JSON_FRAME_BYTES: usize = 1024 * 1024;
const MAX_RESPONSE_BODY_BYTES: usize = 64 * 1024 * 1024;
const CONNECT_ATTEMPTS: usize = 20;
const CONNECT_RETRY_DELAY: Duration = Duration::from_millis(100);

#[derive(Debug, Error, Serialize)]
#[serde(tag = "kind", content = "message")]
pub enum CoreError {
    #[error("core connection failed: {0}")]
    Connection(String),
    #[error("core protocol failed: {0}")]
    Protocol(String),
    #[error("core returned {code}: {message}")]
    Remote { code: String, message: String },
    #[error("core response could not be decoded: {0}")]
    Decode(String),
    #[error("core sidecar could not be started: {0}")]
    Sidecar(String),
    #[error("core daemon startup failed: {0}")]
    Startup(String),
    #[cfg(not(any(windows, unix)))]
    #[error("core IPC is unsupported on this platform")]
    UnsupportedPlatform,
}

#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum IpcOperation {
    Health,
    Status,
    RecordStart,
    RecordStop,
    RecordMark,
    SettingsGet,
    SettingsUpdate,
    PlaybackStatus,
    PlaybackManifest,
    PlaybackVideoInit,
    PlaybackVideoSegment,
    PlaybackThumbnail,
    PlaybackAudioInit,
    PlaybackAudioSegment,
    ClipExport,
    ClipRename,
    ClipDelete,
    ClipTrim,
    RecordingsList,
    RecordingMarkersList,
    ClipsList,
    Shutdown,
}

#[derive(Debug, Serialize)]
struct IpcRequest {
    operation: IpcOperation,
    payload: Value,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "snake_case")]
enum BodyKind {
    Empty,
    Json,
    Text,
    Bytes,
}

#[derive(Debug, Deserialize)]
struct RemoteError {
    code: String,
    message: String,
}

#[derive(Debug, Deserialize)]
struct ResponseHeader {
    ok: bool,
    body_kind: BodyKind,
    #[allow(dead_code)]
    content_type: Option<String>,
    body_length: u64,
    error: Option<RemoteError>,
}

trait IpcStream: AsyncRead + AsyncWrite + Unpin + Send {}
impl<T> IpcStream for T where T: AsyncRead + AsyncWrite + Unpin + Send {}

type BoxedIpcStream = Pin<Box<dyn IpcStream>>;

#[derive(Debug, Clone, Default)]
pub struct CoreClient;

impl CoreClient {
    pub fn new() -> Self {
        Self
    }

    pub async fn health_once(&self) -> Result<String, CoreError> {
        let (header, body) = self
            .request_with_attempts(IpcOperation::Health, Value::Null, 1)
            .await?;
        match header.body_kind {
            BodyKind::Text => {
                String::from_utf8(body).map_err(|error| CoreError::Decode(error.to_string()))
            }
            BodyKind::Json | BodyKind::Empty | BodyKind::Bytes => Err(CoreError::Protocol(
                "expected a text health response".to_string(),
            )),
        }
    }

    pub async fn json(&self, operation: IpcOperation, payload: Value) -> Result<Value, CoreError> {
        let (header, body) = self.request(operation, payload).await?;
        match header.body_kind {
            BodyKind::Json => {
                serde_json::from_slice(&body).map_err(|error| CoreError::Decode(error.to_string()))
            }
            BodyKind::Empty => Err(CoreError::Protocol("expected a JSON response".to_string())),
            BodyKind::Text | BodyKind::Bytes => {
                Err(CoreError::Protocol("expected a JSON response".to_string()))
            }
        }
    }

    pub async fn text(&self, operation: IpcOperation, payload: Value) -> Result<String, CoreError> {
        let (header, body) = self.request(operation, payload).await?;
        match header.body_kind {
            BodyKind::Text => {
                String::from_utf8(body).map_err(|error| CoreError::Decode(error.to_string()))
            }
            BodyKind::Json => Err(CoreError::Protocol("expected a text response".to_string())),
            BodyKind::Empty => Ok(String::new()),
            BodyKind::Bytes => Err(CoreError::Protocol("expected a text response".to_string())),
        }
    }

    pub async fn bytes(
        &self,
        operation: IpcOperation,
        payload: Value,
    ) -> Result<Vec<u8>, CoreError> {
        let (header, body) = self.request(operation, payload).await?;
        match header.body_kind {
            BodyKind::Bytes => Ok(body),
            BodyKind::Empty => Ok(Vec::new()),
            BodyKind::Json | BodyKind::Text => Err(CoreError::Protocol(
                "expected a binary response".to_string(),
            )),
        }
    }

    pub async fn empty(&self, operation: IpcOperation, payload: Value) -> Result<(), CoreError> {
        let (header, _) = self.request(operation, payload).await?;
        if !matches!(header.body_kind, BodyKind::Empty) {
            return Err(CoreError::Protocol(
                "expected an empty response".to_string(),
            ));
        }
        Ok(())
    }

    async fn request(
        &self,
        operation: IpcOperation,
        payload: Value,
    ) -> Result<(ResponseHeader, Vec<u8>), CoreError> {
        self.request_with_attempts(operation, payload, CONNECT_ATTEMPTS)
            .await
    }

    async fn request_with_attempts(
        &self,
        operation: IpcOperation,
        payload: Value,
        attempts: usize,
    ) -> Result<(ResponseHeader, Vec<u8>), CoreError> {
        let mut stream = self.connect(attempts).await?;
        let request = IpcRequest { operation, payload };
        write_json_frame(&mut stream, &request).await?;

        let header: ResponseHeader = read_json_frame(&mut stream).await?;
        let body_length = usize::try_from(header.body_length).map_err(|_| {
            CoreError::Protocol("response body length overflowed usize".to_string())
        })?;
        if body_length > MAX_RESPONSE_BODY_BYTES {
            return Err(CoreError::Protocol(format!(
                "response body exceeds {} bytes",
                MAX_RESPONSE_BODY_BYTES
            )));
        }

        let mut body = vec![0; body_length];
        if body_length > 0 {
            stream
                .read_exact(&mut body)
                .await
                .map_err(|error| CoreError::Connection(error.to_string()))?;
        }

        if !header.ok {
            let error = header.error.unwrap_or(RemoteError {
                code: "unknown_error".to_string(),
                message: "core returned an unsuccessful response".to_string(),
            });
            return Err(CoreError::Remote {
                code: error.code,
                message: error.message,
            });
        }

        Ok((header, body))
    }

    async fn connect(&self, attempts: usize) -> Result<BoxedIpcStream, CoreError> {
        #[cfg(not(any(windows, unix)))]
        return Err(CoreError::UnsupportedPlatform);

        let mut last_error = None;
        for attempt in 0..attempts {
            match connect_once().await {
                Ok(stream) => return Ok(stream),
                Err(error) => {
                    last_error = Some(error);
                    if attempt + 1 < attempts {
                        tokio::time::sleep(CONNECT_RETRY_DELAY).await;
                    }
                }
            }
        }

        Err(CoreError::Connection(
            last_error.unwrap_or_else(|| "unable to connect to core".to_string()),
        ))
    }
}

async fn connect_once() -> Result<BoxedIpcStream, String> {
    #[cfg(windows)]
    {
        let stream = ClientOptions::new()
            .open(PIPE_NAME)
            .map_err(|error| format!("opening {PIPE_NAME}: {error}"))?;
        return Ok(Box::pin(stream));
    }

    #[cfg(unix)]
    {
        let path = std::env::temp_dir().join("cleaver-core.sock");
        let stream = UnixStream::connect(&path)
            .await
            .map_err(|error| format!("opening {}: {error}", path.display()))?;
        return Ok(Box::pin(stream));
    }

    #[cfg(not(any(windows, unix)))]
    {
        Err("unsupported platform".to_string())
    }
}

async fn read_json_frame<R, T>(reader: &mut R) -> Result<T, CoreError>
where
    R: AsyncRead + Unpin,
    T: for<'de> Deserialize<'de>,
{
    let length = reader
        .read_u32_le()
        .await
        .map_err(|error| CoreError::Connection(error.to_string()))? as usize;
    if length > MAX_JSON_FRAME_BYTES {
        return Err(CoreError::Protocol(format!(
            "JSON frame exceeds {} bytes",
            MAX_JSON_FRAME_BYTES
        )));
    }

    let mut bytes = vec![0; length];
    reader
        .read_exact(&mut bytes)
        .await
        .map_err(|error| CoreError::Connection(error.to_string()))?;
    serde_json::from_slice(&bytes).map_err(|error| CoreError::Protocol(error.to_string()))
}

async fn write_json_frame<W, T>(writer: &mut W, value: &T) -> Result<(), CoreError>
where
    W: AsyncWrite + Unpin,
    T: Serialize,
{
    let bytes =
        serde_json::to_vec(value).map_err(|error| CoreError::Protocol(error.to_string()))?;
    let length = u32::try_from(bytes.len())
        .map_err(|_| CoreError::Protocol("JSON frame length overflowed u32".to_string()))?;
    if bytes.len() > MAX_JSON_FRAME_BYTES {
        return Err(CoreError::Protocol(format!(
            "JSON frame exceeds {} bytes",
            MAX_JSON_FRAME_BYTES
        )));
    }
    writer
        .write_u32_le(length)
        .await
        .map_err(|error| CoreError::Connection(error.to_string()))?;
    writer
        .write_all(&bytes)
        .await
        .map_err(|error| CoreError::Connection(error.to_string()))?;
    writer
        .flush()
        .await
        .map_err(|error| CoreError::Connection(error.to_string()))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::IpcOperation;

    #[test]
    fn clip_trim_uses_the_snake_case_wire_name() {
        let operation =
            serde_json::to_string(&IpcOperation::ClipTrim).expect("clip trim operation serializes");

        assert_eq!(operation, "\"clip_trim\"");
    }
}
