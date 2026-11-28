<script lang="ts">
</script>

<svg
  class="pointer-events-none invisible fixed w-0 h-0 -z-10"
  aria-hidden="true"
>
  <defs>
    <filter id="filter-turb">
      <feTurbulence
        id="turb"
        type="fractalNoise"
        baseFrequency="0"
        numOctaves="1"
        result="warp"
      />
      <feDisplacementMap
        id="disp"
        xChannelSelector="R"
        yChannelSelector="G"
        scale="30"
        in="SourceGraphic"
        in2="warp"
      />
    </filter>
    <filter id="pixelate">
      <feFlood x="4" y="4" width="2" height="2" />
      <feComposite width="8" height="8" />
      <feTile result="grid" />
      <feComposite in="SourceGraphic" in2="grid" operator="in" />
      <feMorphology operator="dilate" radius="4" />
    </filter>
    <filter id="pixelate-less" x="0" y="0">
      <feFlood x="4" y="4" width="2" height="2" />
      <feComposite width="8" height="8" />
      <feTile result="grid" />
      <feComposite in="SourceGraphic" in2="grid" operator="in" />
      <feMorphology operator="dilate" radius="4" result="pixelated-base" />
      <feComponentTransfer in="SourceGraphic" result="faded-original">
        <feFuncA type="linear" slope="0.4" />
      </feComponentTransfer>
      <feMerge>
        <feMergeNode in="pixelated-base" />
        <feMergeNode in="faded-original" />
      </feMerge>
    </filter>
  </defs>
</svg>
