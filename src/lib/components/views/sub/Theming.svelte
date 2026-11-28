<script lang="ts">
  import Button from '#lib/components/ui/Button.svelte';
  import TextInput from '#lib/components/ui/TextInput.svelte';
  /*
    ? Make this a theme editor later
    - Short preview:
      - One of each element
    - Full preview:
      - All sizes / types of elements
  */
</script>

<div class="flex flex-col py-8 size-full overflow-auto items-center">
  <div class="m6x11-md">Custom Themes Coming soon!</div>
  <br />

  <div class="flex flex-col justify-start items-center gap-2">
    <TextInput placeholder="Primary input" />
    <TextInput placeholder="Primary input" isize="md" />
  </div>

  <br />
  <div class="flex flex-col justify-start items-center space-x-2">
    <div class="m6x11-md">Buttons</div>
    <div class="flex flex-row justify-evenly items-center space-x-4">
      <Button size="lg">Big Button</Button>
      <Button size="md">Med Button</Button>
      <Button size="sm">Small Button</Button>
    </div>
    <div class="flex flex-row justify-evenly items-center space-x-4">
      <Button color="secondary" size="lg">Big Button</Button>
      <Button color="secondary" size="md">Med Button</Button>
      <Button color="secondary" size="sm">Small Button</Button>
    </div>
    <div class="flex flex-row justify-evenly items-center space-x-4">
      <Button color="accent" size="lg">Big Button</Button>
      <Button color="accent" size="md">Med Button</Button>
      <Button color="accent" size="sm">Small Button</Button>
    </div>
    <br />
    <div class="flex flex-row justify-evenly items-center space-x-4">
      <Button color="error" size="lg">Big Button</Button>
      <Button color="error" size="md">Med Button</Button>
      <Button color="error" size="sm">Small Button</Button>
    </div>
    <div class="flex flex-row justify-evenly items-center space-x-4">
      <Button color="success" size="lg">Big Button</Button>
      <Button color="success" size="md">Med Button</Button>
      <Button color="success" size="sm">Small Button</Button>
    </div>
    <div class="flex flex-row justify-evenly items-center space-x-4">
      <Button color="warn" size="lg">Big Button</Button>
      <Button color="warn" size="md">Med Button</Button>
      <Button color="warn" size="sm">Small Button</Button>
    </div>
    <div class="flex flex-row justify-evenly items-center space-x-4">
      <Button color="info" size="lg">Big Button</Button>
      <Button color="info" size="md">Med Button</Button>
      <Button color="accent" size="sm">Small Button</Button>
    </div>
  </div>
</div>
