<script lang="ts">
</script>

<svg
  class="pointer-events-none invisible fixed w-0 h-0 -z-10 inset-0"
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
  </defs>
</svg>
