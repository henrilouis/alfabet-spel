// The parts of three.js that js/bricks3d.js uses, bundled into js/vendor/three.js
// so the app needs no build step and works offline. To update, in an empty folder:
//   npm i three@0.188.0 esbuild
//   npx esbuild <repo>/tools/three-entry.js --bundle --minify --format=esm \
//     --legal-comments=inline --outfile=<repo>/js/vendor/three.js
// (with NODE_PATH set to that folder's node_modules)
export {
  BackSide, BoxGeometry, Color, CylinderGeometry, DirectionalLight, Group, HemisphereLight,
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, Quaternion, Scene, ShadowMaterial, Vector3, WebGLRenderer,
} from 'three';
export { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
