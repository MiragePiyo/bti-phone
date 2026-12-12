import tailwindcss from '@tailwindcss/postcss'
import postcssOklabFunction from '@csstools/postcss-oklab-function'
import postcssColorMixFunction from '@csstools/postcss-color-mix-function'

// FiveMのCEF(Chromium)は Chrome 111 未満で、グラデーションの補間方式指定
// （linear-gradient(... in oklab, ...)）を解釈できずグラデーション全体が無効化される。
// Tailwind v4 は --tw-gradient-position に " in oklab" を付与するため、この custom property
// からのみ補間指定を除去する。color-mix(in oklab,...) は別途 hex フォールバックがあり壊すと
// 逆効果なので対象にしない。
const stripGradientInterpolationMethod = () => ({
  postcssPlugin: 'strip-gradient-interpolation-method',
  Declaration(decl) {
    if (decl.prop === '--tw-gradient-position') {
      decl.value = decl.value.replace(/\s+in okl(ab|ch)\b/g, '')
    }
  },
})
stripGradientInterpolationMethod.postcss = true

export default {
  plugins: [
    tailwindcss(),
    // FiveMのCEFは oklch()/color-mix() をサポートする Chrome 111 より古いため、
    // Tailwind v4 が既定で出力するこれらの色関数を rgb へ変換して互換性を確保する。
    postcssOklabFunction({ preserve: false }),
    postcssColorMixFunction({ preserve: false }),
    // グラデーションの " in oklab" 補間指定を除去（上記コメント参照）。
    stripGradientInterpolationMethod(),
  ],
}
