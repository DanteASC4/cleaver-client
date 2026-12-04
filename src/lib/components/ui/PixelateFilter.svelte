<script lang="ts">
  type PixelateFilterProps = {
    id: string;
    size?: number;
    crossLayers?: boolean;
  };

  let { id, size = 16, crossLayers = false }: PixelateFilterProps = $props();
</script>

<svg
  class="pointer-events-none invisible fixed w-0 h-0 -z-10 inset-0"
  aria-hidden="true"
>
  <defs>
    <filter {id} x="0" y="0" width="1" height="1">
      <feConvolveMatrix
        kernelMatrix="1 1 1
                      1 1 1
                      1 1 1"
        result="AVG"
      />
      <feFlood x="1" y="1" width="1" height="1" />
      <feComposite
        operator="arithmetic"
        k1="0"
        k2="1"
        k3="0"
        k4="0"
        width={size}
        height={size}
      />
      <feTile result="TILE" />
      <feComposite
        in="AVG"
        in2="TILE"
        operator="in"
        k1="0"
        k2="1"
        k3="0"
        k4="0"
      />
      <feMorphology operator="dilate" radius={size / 2} result="NORMAL" />
      {#if crossLayers}
        <feConvolveMatrix
          kernelMatrix="1 1 1
                              1 1 1
                              1 1 1"
          result="AVG"
        />
        <feFlood x="1" y="1" width="1" height="1" />
        <feComposite
          in2="SourceGraphic"
          operator="arithmetic"
          k1="0"
          k2="1"
          k3="0"
          k4="0"
          width={size / 2}
          height={size}
        />
        <feTile result="TILE" />
        <feComposite
          in="AVG"
          in2="TILE"
          operator="in"
          k1="0"
          k2="1"
          k3="0"
          k4="0"
        />
        <feMorphology
          operator="dilate"
          radius={size / 2}
          result={'FALLBACKX'}
        />
        <feConvolveMatrix
          kernelMatrix="1 1 1
                              1 1 1
                              1 1 1"
          result="AVG"
        />
        <feFlood x="1" y="1" width="1" height="1" />
        <feComposite
          in2="SourceGraphic"
          operator="arithmetic"
          k1="0"
          k2="1"
          k3="0"
          k4="0"
          width={size}
          height={size / 2}
        />
        <feTile result="TILE" />
        <feComposite
          in="AVG"
          in2="TILE"
          operator="in"
          k1="0"
          k2="1"
          k3="0"
          k4="0"
        />
        <feMorphology
          operator="dilate"
          radius={size / 2}
          result={'FALLBACKY'}
        />
        <feMerge>
          <feMergeNode in="FALLBACKX" />
          <feMergeNode in="FALLBACKY" />
          <feMergeNode in="NORMAL" />
        </feMerge>
      {:else}
        <feMergeNode in="NORMAL" />
      {/if}
    </filter>
  </defs>
</svg>
