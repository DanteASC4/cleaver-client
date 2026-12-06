<script lang="ts">
  import { Appstate } from '#lib/appstate.svelte.ts';
  import { onMount } from 'svelte';

  function setBorderImages() {
    const root = document.documentElement;
    // ? For when actual theming is setup. Will have some named & a 'user' theme that users can adjust
    // const themeSelect = document.querySelector('#theme');
    if (!root) {
      console.error('Could not get root element for theme updating!');
      return;
    }
    // let styleTag: HTMLStyleElement;
    const checkStyleTag = root.querySelector(`#customBorders`);
    if (!checkStyleTag) {
      const madeStyleTag = document.createElement('style');
      madeStyleTag.id = 'customBorders';
      // styleTag = madeStyleTag;
    }

    const readComputed = (vname: string) =>
      getComputedStyle(root).getPropertyValue(vname).trim();

    const colorBorderSvg = (color: string) =>
      `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" shape-rendering="crispEdges" viewBox="0 0 32 32"><path fill="${color}" d="M12 2h8v28h-8zM6 6h6v20H6zM20 6h6v20h-6zM0 12h6v8H0zM26 12h6v8h-6z"/><path fill="${color}" d="M0 20h6v2H0zM26 20h6v2h-6zM4 22h2v6H4zM26 22h2v6h-2zM6 26h6v2H6zM20 26h6v2h-6zM10 28h2v4h-2zM20 28h2v4h-2zM12 30h8v2h-8z" opacity=".569"/></svg>`;

    const prepBorderSvg = (svgstr: string) =>
      `url("data:image/svg+xml,${encodeURIComponent(svgstr)}")`;

    // const updateRootProperty = (vname: string, vvalue: string) =>
    //   root.style.setProperty(vname, vvalue);

    function updateAllBordersToThemeVals() {
      const targetColors = [
        'primary',
        'secondary',
        'accent',
        'error',
        'success',
        'warn',
        'info',
      ];

      Appstate.themeSheet.replaceSync(':root {}');
      const rootRule = Appstate.themeSheet.cssRules[0];

      if (rootRule instanceof CSSStyleRule) {
        for (const color of targetColors) {
          const actualCol = readComputed(`--color-${color}`);
          const asBorder = prepBorderSvg(colorBorderSvg(actualCol));
          rootRule.style.setProperty(`--border-image-${color}`, asBorder);
        }
      } else {
        console.error('Could not get root rule for theme stylesheet!');
      }

      // styleTag.ins

      // const primaryCol = readComputed('--color-primary');
      // const primaryBorder = prepBorderSvg(colorBorderSvg(primaryCol));
      //
      // const secondaryCol = readComputed('--color-secondary');
      // const secondaryBorder = prepBorderSvg(colorBorderSvg(secondaryCol));
      //
      // const accentCol = readComputed('--color-accent');
      // const accentBorder = prepBorderSvg(colorBorderSvg(accentCol));
      //
      // const errorCol = readComputed('--color-error');
      // const errorBorder = prepBorderSvg(colorBorderSvg(errorCol));
      //
      // const successCol = readComputed('--color-success');
      // const successBorder = prepBorderSvg(colorBorderSvg(successCol));
      //
      // const warnCol = readComputed('--color-warn');
      // const warnBorder = prepBorderSvg(colorBorderSvg(warnCol));
      //
      // const infoCol = readComputed('--color-info');
      // const infoBorder = prepBorderSvg(colorBorderSvg(infoCol));

      // updateRootProperty('--border-image-primary', primaryBorder);
      // updateRootProperty('--border-image-secondary', secondaryBorder);
      // updateRootProperty('--border-image-accent', accentBorder);
    }

    updateAllBordersToThemeVals();
  }

  onMount(() => {
    setBorderImages();
  });
</script>
