# src/components/sot

- Tourist state lives in the URL of `/` (`town`, `layers`, `ticket`, `pickup`), not in separate
  routes: the demo phone frame must keep the reporter beside it while the tourist moves around.
- The map is MapLibre GL in `sot-map.tsx`, loaded with `React.lazy` inside `ClientOnly`; pins are
  DOM markers built with `textContent`; `FlatMap` is the no-WebGL fallback. No Leaflet.
