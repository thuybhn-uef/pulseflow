/** Barrel: the WebGL aquarium lives in ./scene3d/*; this file keeps every existing import path working. */
export { default } from "./scene3d/Aquarium3D";
export type { Aquarium3DAction, Aquarium3DProps } from "./scene3d/Aquarium3D";
export { add, clay, disposeTree as disposeObject3D, emit, gloss, grp, heartGeometry, pool, waveAt } from "./scene3d/materials";
export type { Particle, V3 } from "./scene3d/materials";
export { POSES, createPetRig } from "./scene3d/pets";
export type { PoseName, PoseVec, Rig } from "./scene3d/pets";
export { createHabitatProps, fish, habitatSky, habitatTheme, swimmer } from "./scene3d/habitats";
export type { Habitat, HabitatTheme } from "./scene3d/habitats";
export { poseRig } from "./scene3d/posture";
export type { Drive } from "./scene3d/posture";
export { createPetLife } from "./scene3d/behaviors";
export type { PetBehavior, PetCommand, PetFx, PetLife, PetWorld, ShoreSpots } from "./scene3d/behaviors";
