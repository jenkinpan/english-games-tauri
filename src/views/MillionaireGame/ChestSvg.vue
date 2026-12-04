<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    theme: number
    variant?: 'pick' | 'open'
    selected?: boolean
  }>(),
  {
    variant: 'pick',
    selected: false,
  },
)

const themeIndex = computed(() => {
  const i = Number(props.theme)
  return i === 0 || i === 1 || i === 2 ? i : 0
})

interface ThemePalette {
  main: string
  accent: string
  line: string
  lidFill: string
  bodyFill: string
  pickTx: string
  pickTy: string
  pickRot: string
  openTx: string
  openRot: string
}

const PALETTES: ThemePalette[] = [
  {
    main: 'var(--ctp-mauve)',
    accent: 'var(--ctp-lavender)',
    line: 'var(--ctp-mauve)',
    lidFill: 'color-mix(in srgb,var(--ctp-mauve) 55%,var(--ctp-base))',
    bodyFill: 'color-mix(in srgb,var(--ctp-mauve) 40%,var(--ctp-surface0))',
    pickTx: '-28px',
    pickTy: '-20px',
    pickRot: '-30deg',
    openTx: '-26px,-22px',
    openRot: '-28deg',
  },
  {
    main: 'var(--ctp-yellow)',
    accent: 'var(--ctp-yellow)',
    line: 'var(--ctp-yellow)',
    lidFill: 'color-mix(in srgb,var(--ctp-yellow) 60%,var(--ctp-surface0))',
    bodyFill: 'color-mix(in srgb,var(--ctp-yellow) 40%,var(--ctp-surface0))',
    pickTx: '0px',
    pickTy: '-26px',
    pickRot: '0deg',
    openTx: '0px,-28px',
    openRot: '0deg',
  },
  {
    main: 'var(--ctp-teal)',
    accent: 'var(--ctp-teal)',
    line: 'var(--ctp-sapphire)',
    lidFill: 'color-mix(in srgb,var(--ctp-teal) 55%,var(--ctp-surface0))',
    bodyFill: 'color-mix(in srgb,var(--ctp-teal) 40%,var(--ctp-surface0))',
    pickTx: '28px',
    pickTy: '-20px',
    pickRot: '30deg',
    openTx: '26px,-22px',
    openRot: '28deg',
  },
]

const c = computed(() => PALETTES[themeIndex.value])
const isBig = computed(() => themeIndex.value === 1)
const lidOpen = computed(() => props.variant === 'open' || props.selected)

const lidStyle = computed(() => ({
  transformOrigin: isBig.value ? '60px 62px' : '50px 52px',
  '--lid-tx': c.value.pickTx,
  '--lid-ty': c.value.pickTy,
  '--lid-rot': c.value.pickRot,
}))

const openGeo = computed(() => {
  const sz = isBig.value ? 260 : 220
  const vw = sz
  const vh = sz + 10
  const bx = 16
  const bw = vw - 32
  const bodyY = vh * 0.48
  const bodyH = vh * 0.44
  const lidH = vh * 0.3
  const lidY = vh * 0.18
  return { sz, vw, vh, bx, bw, bodyY, bodyH, lidH, lidY }
})

const openBodyFill = computed(
  () => `color-mix(in srgb,${c.value.main} 50%,var(--ctp-surface0))`,
)
const openLidFill = computed(
  () => `color-mix(in srgb,${c.value.main} 65%,var(--ctp-base))`,
)
</script>

<template>
  <svg
    v-if="variant === 'pick'"
    :width="isBig ? 220 : 180"
    :height="isBig ? 234 : 194"
    :viewBox="isBig ? '0 0 120 128' : '0 0 100 108'"
    fill="none"
  >
    <ellipse
      :cx="isBig ? 60 : 50"
      :cy="isBig ? 123 : 104"
      :rx="isBig ? 42 : 32"
      :ry="isBig ? 6 : 5"
      fill="var(--ctp-shadow, rgba(0,0,0,.45))"
    />
    <g :class="{ 'chest-lid-open': lidOpen }" :style="lidStyle">
      <rect
        x="12"
        y="24"
        :width="isBig ? 96 : 76"
        :height="isBig ? 40 : 30"
        :rx="isBig ? 7 : 6"
        :fill="c.lidFill"
      />
      <rect
        x="12"
        y="24"
        :width="isBig ? 96 : 76"
        :height="isBig ? 40 : 30"
        :rx="isBig ? 7 : 6"
        fill="none"
        :stroke="c.main"
        :stroke-width="isBig ? 1.5 : 1.2"
      />
      <line
        :x1="isBig ? 38 : 31"
        y1="24"
        :x2="isBig ? 38 : 31"
        :y2="isBig ? 64 : 54"
        :stroke="c.line"
        :stroke-width="isBig ? 1 : 0.8"
        :opacity="isBig ? 0.4 : 0.45"
      />
      <line
        :x1="isBig ? 60 : 50"
        y1="24"
        :x2="isBig ? 60 : 50"
        :y2="isBig ? 64 : 54"
        :stroke="c.line"
        :stroke-width="isBig ? 1 : 0.8"
        :opacity="isBig ? 0.4 : 0.45"
      />
      <line
        :x1="isBig ? 82 : 69"
        y1="24"
        :x2="isBig ? 82 : 69"
        :y2="isBig ? 64 : 54"
        :stroke="c.line"
        :stroke-width="isBig ? 1 : 0.8"
        :opacity="isBig ? 0.4 : 0.45"
      />
      <rect
        x="12"
        :y="isBig ? 41 : 36"
        :width="isBig ? 96 : 76"
        :height="isBig ? 9 : 7"
        rx="1"
        :fill="c.accent"
        :opacity="isBig ? 0.35 : 0.3"
      />
      <template v-if="isBig">
        <circle cx="24" cy="45" r="2.5" :fill="c.accent" opacity=".9" />
        <circle cx="96" cy="45" r="2.5" :fill="c.accent" opacity=".9" />
      </template>
      <ellipse
        :cx="isBig ? 60 : 50"
        cy="23"
        :rx="isBig ? 8 : 6"
        :ry="isBig ? 4 : 3"
        :fill="c.accent"
      />
    </g>
    <rect
      x="12"
      :y="isBig ? 62 : 52"
      :width="isBig ? 96 : 76"
      :height="isBig ? 58 : 48"
      :rx="isBig ? 7 : 6"
      :fill="c.bodyFill"
    />
    <rect
      x="12"
      :y="isBig ? 62 : 52"
      :width="isBig ? 96 : 76"
      :height="isBig ? 58 : 48"
      :rx="isBig ? 7 : 6"
      fill="none"
      :stroke="c.main"
      :stroke-width="isBig ? 1.5 : 1.2"
    />
    <line
      :x1="isBig ? 38 : 31"
      :y1="isBig ? 62 : 52"
      :x2="isBig ? 38 : 31"
      :y2="isBig ? 120 : 100"
      :stroke="c.line"
      :stroke-width="isBig ? 1 : 0.8"
      :opacity="isBig ? 0.3 : 0.35"
    />
    <line
      :x1="isBig ? 60 : 50"
      :y1="isBig ? 62 : 52"
      :x2="isBig ? 60 : 50"
      :y2="isBig ? 120 : 100"
      :stroke="c.line"
      :stroke-width="isBig ? 1 : 0.8"
      :opacity="isBig ? 0.3 : 0.35"
    />
    <line
      :x1="isBig ? 82 : 69"
      :y1="isBig ? 62 : 52"
      :x2="isBig ? 82 : 69"
      :y2="isBig ? 120 : 100"
      :stroke="c.line"
      :stroke-width="isBig ? 1 : 0.8"
      :opacity="isBig ? 0.3 : 0.35"
    />
    <rect
      x="12"
      :y="isBig ? 78 : 64"
      :width="isBig ? 96 : 76"
      :height="isBig ? 9 : 7"
      rx="1"
      :fill="c.accent"
      opacity=".3"
    />
    <rect
      :x="isBig ? 46 : 39"
      :y="isBig ? 72 : 60"
      :width="isBig ? 28 : 22"
      :height="isBig ? 18 : 14"
      :rx="isBig ? 4 : 3"
      :fill="c.accent"
    />
    <path
      :d="
        isBig
          ? 'M51 72 Q51 63 60 63 Q69 63 69 72'
          : 'M43 60 Q43 54 50 54 Q57 54 57 60'
      "
      stroke="var(--ctp-surface0)"
      :stroke-width="isBig ? 2.5 : 2"
      fill="none"
    />
    <circle
      :cx="isBig ? 60 : 50"
      :cy="isBig ? 81 : 67"
      :r="isBig ? 3.5 : 3"
      fill="var(--ctp-base)"
    />
    <circle
      :cx="isBig ? 19 : 17"
      :cy="isBig ? 68 : 57"
      :r="isBig ? 3.5 : 2.5"
      :fill="c.accent"
    />
    <circle
      :cx="isBig ? 101 : 83"
      :cy="isBig ? 68 : 57"
      :r="isBig ? 3.5 : 2.5"
      :fill="c.accent"
    />
    <circle
      :cx="isBig ? 19 : 17"
      :cy="isBig ? 112 : 93"
      :r="isBig ? 3.5 : 2.5"
      :fill="c.accent"
    />
    <circle
      :cx="isBig ? 101 : 83"
      :cy="isBig ? 112 : 93"
      :r="isBig ? 3.5 : 2.5"
      :fill="c.accent"
    />
  </svg>

  <svg
    v-else
    :width="openGeo.sz"
    :height="openGeo.sz + 10"
    :viewBox="`0 0 ${openGeo.vw} ${openGeo.vh}`"
    fill="none"
  >
    <ellipse
      :cx="openGeo.vw / 2"
      :cy="openGeo.vh - 4"
      :rx="openGeo.bw / 2 + 2"
      ry="5"
      fill="var(--ctp-shadow, rgba(0,0,0,.45))"
    />
    <g
      :style="{
        transform: `translate(${c.openTx}) rotate(${c.openRot})`,
        transformOrigin: `${openGeo.vw / 2}px ${openGeo.bodyY}px`,
      }"
    >
      <rect
        :x="openGeo.bx"
        :y="openGeo.lidY"
        :width="openGeo.bw"
        :height="openGeo.lidH"
        rx="6"
        :fill="openLidFill"
      />
      <rect
        :x="openGeo.bx"
        :y="openGeo.lidY"
        :width="openGeo.bw"
        :height="openGeo.lidH"
        rx="6"
        fill="none"
        :stroke="c.main"
        stroke-width="1.3"
      />
      <rect
        :x="openGeo.bx"
        :y="openGeo.lidY + openGeo.lidH * 0.45"
        :width="openGeo.bw"
        :height="openGeo.lidH * 0.2"
        rx="1"
        :fill="c.accent"
        opacity=".3"
      />
      <ellipse
        :cx="openGeo.vw / 2"
        :cy="openGeo.lidY - 1"
        rx="7"
        ry="3.5"
        :fill="c.accent"
      />
    </g>
    <rect
      :x="openGeo.bx"
      :y="openGeo.bodyY"
      :width="openGeo.bw"
      :height="openGeo.bodyH"
      rx="6"
      :fill="openBodyFill"
    />
    <rect
      :x="openGeo.bx"
      :y="openGeo.bodyY"
      :width="openGeo.bw"
      :height="openGeo.bodyH"
      rx="6"
      fill="none"
      :stroke="c.main"
      stroke-width="1.3"
    />
    <rect
      :x="openGeo.bx"
      :y="openGeo.bodyY + openGeo.bodyH * 0.25"
      :width="openGeo.bw"
      :height="openGeo.bodyH * 0.15"
      rx="1"
      :fill="c.accent"
      opacity=".3"
    />
    <rect
      :x="openGeo.vw / 2 - 12"
      :y="openGeo.bodyY + openGeo.bodyH * 0.1"
      width="24"
      height="15"
      rx="3"
      :fill="c.accent"
    />
    <path
      :d="`M${openGeo.vw / 2 - 8} ${openGeo.bodyY + openGeo.bodyH * 0.1} Q${openGeo.vw / 2 - 8} ${openGeo.bodyY + openGeo.bodyH * 0.04} ${openGeo.vw / 2} ${openGeo.bodyY + openGeo.bodyH * 0.04} Q${openGeo.vw / 2 + 8} ${openGeo.bodyY + openGeo.bodyH * 0.04} ${openGeo.vw / 2 + 8} ${openGeo.bodyY + openGeo.bodyH * 0.1}`"
      stroke="var(--ctp-surface0)"
      stroke-width="2"
      fill="none"
    />
    <circle
      :cx="openGeo.vw / 2"
      :cy="openGeo.bodyY + openGeo.bodyH * 0.22"
      r="3.5"
      fill="var(--ctp-base)"
    />
    <circle
      :cx="openGeo.bx + 5"
      :cy="openGeo.bodyY + 6"
      r="3"
      :fill="c.accent"
    />
    <circle
      :cx="openGeo.bx + openGeo.bw - 5"
      :cy="openGeo.bodyY + 6"
      r="3"
      :fill="c.accent"
    />
    <circle
      :cx="openGeo.bx + 5"
      :cy="openGeo.bodyY + openGeo.bodyH - 6"
      r="3"
      :fill="c.accent"
    />
    <circle
      :cx="openGeo.bx + openGeo.bw - 5"
      :cy="openGeo.bodyY + openGeo.bodyH - 6"
      r="3"
      :fill="c.accent"
    />
  </svg>
</template>

<style scoped>
.chest-lid-open {
  transition: transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
  transform: translate(var(--lid-tx, -28px), var(--lid-ty, -20px))
    rotate(var(--lid-rot, -30deg));
}
</style>
