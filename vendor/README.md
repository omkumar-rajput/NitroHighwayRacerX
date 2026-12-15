# Vendored runtime dependencies

The game previously loaded its two runtime libraries from the unpkg CDN
at page load, so it could not start offline and broke whenever the CDN
was unreachable. The exact pinned builds are now vendored here and
`index.html` points at the local copies. Versions are unchanged.

| Library | Version | Source package | Licence |
| --- | --- | --- | --- |
| Three.js | 0.165.0 | npm `three@0.165.0` | MIT |
| PeerJS | 1.5.4 | npm `peerjs@1.5.4` | MIT |

## Contents

- `three@0.165.0/build/three.module.js` — the full Three.js module build.
- `three@0.165.0/examples/jsm/` — only the addons the game imports,
  plus their transitive addon dependencies (17 files, computed from the
  import graph): loaders (DRACO, GLTF, RGBE), objects (Sky),
  postprocessing (EffectComposer, MaskPass, OutputPass, Pass, RenderPass,
  SMAAPass, ShaderPass, UnrealBloomPass), shaders (CopyShader,
  LuminosityHighPassShader, OutputShader, SMAAShader) and
  utils (BufferGeometryUtils).
- `peerjs@1.5.4/peerjs.min.js` — the PeerJS browser bundle
  (exposes `window.Peer`, as before).

## Integrity (SHA-256 of the vendored files)

```
5916c8dfb5f4e3eede312de305345868d4a0a8105383b080c6985565d6e79b46  three@0.165.0/build/three.module.js
ad5d8870d1e389914f9cba8d35be313c4327c69ee0a221e482e9bf7621136fe5  peerjs@1.5.4/peerjs.min.js
cc54e930544deb21180d2b3425138556b7e4d27a01c8f58caf132eb8d8b731a5  three@0.165.0/examples/jsm/loaders/DRACOLoader.js
32e8ea1535e3016302dec82371beccd60e9cd371ee09fd8daee2ac45e8148a56  three@0.165.0/examples/jsm/loaders/GLTFLoader.js
f0e87d0008d9484d31358b32befd1bf80e4301f77573cc9a7cf7d871cc3f64b4  three@0.165.0/examples/jsm/loaders/RGBELoader.js
eacd17d5debec3b909d1208304d70024a59c38c58b6533fcd4711f8a6a0b63bc  three@0.165.0/examples/jsm/objects/Sky.js
d234e578618fa816955ebdc059c049c577e203e650e33cf22bde3f232c29e669  three@0.165.0/examples/jsm/postprocessing/EffectComposer.js
328cf7db0da5d9be83ffe39d54b01d5ac1fddf108cc98182ddbb056f5c8b537f  three@0.165.0/examples/jsm/postprocessing/MaskPass.js
32f879d2179087676631c799857a885586b3cdd13b9731bd3b13f06428bd58b7  three@0.165.0/examples/jsm/postprocessing/OutputPass.js
b3c6128340eaa37e40a6a2f1b738e894c855239417d50959759b34a2b5e89f92  three@0.165.0/examples/jsm/postprocessing/Pass.js
6c9b8a539ea16e898f65e4760f14937ef9ea94043bd9842c141e0301f41903e8  three@0.165.0/examples/jsm/postprocessing/RenderPass.js
f3508e3e17f40c1358921b5c7eb3ab60460d97b06fdadf6b0d40b52d3842c44a  three@0.165.0/examples/jsm/postprocessing/SMAAPass.js
3b28a1ee27e0eb96c0eab137a1f442ccf127a926904eced2d51e125ec44af781  three@0.165.0/examples/jsm/postprocessing/ShaderPass.js
8f09315c0cec117a0ca2494d3e3586035b3c4323d6dcb037537cc51b04c3cdba  three@0.165.0/examples/jsm/postprocessing/UnrealBloomPass.js
4e3346db194db56a596cd074e9bdb39fb5eb52040c333e0d29dc4eb1324d3b1d  three@0.165.0/examples/jsm/shaders/CopyShader.js
3d841cc594a0c1767d1b0185720b32761a0133c5f1b70b56658e28f2fb9b7900  three@0.165.0/examples/jsm/shaders/LuminosityHighPassShader.js
749b0c6db135541d1be183c8845a901af3a8bd45a013e84da0b1583c24b1ce4c  three@0.165.0/examples/jsm/shaders/OutputShader.js
3c7e942a25cb09dd431e395e6e91904715a834b2a6e62ec0b9b77c2f8655c369  three@0.165.0/examples/jsm/shaders/SMAAShader.js
c25b7930e570e9ec56173cd3b866ec8d2e10016630db3937efb439daf1cedbf6  three@0.165.0/examples/jsm/utils/BufferGeometryUtils.js
```

## Updating

To bump a version, download the new npm tarball, replace the files,
recompute the addon closure from the game's `three/addons/...` imports,
and update the hashes above. Note the PeerJS *signalling* service used
for hosting/joining rooms is a separate network service and is not
affected by vendoring the client library.
