// bones.js: the fixed skeleton shared by the rig, the animator and the clips. Pure data, no three import.
// Parent names and rest directions are in character space: facing +Z, up +Y, the left side on +X.

// Bones a clip can pose (hips is also a position offset).
export const POSED_BONES = [
  'hips', 'spine', 'chest', 'neck', 'head',
  'shoulder.L', 'shoulder.R', 'upperArm.L', 'upperArm.R', 'foreArm.L', 'foreArm.R', 'hand.L', 'hand.R',
  'thigh.L', 'thigh.R', 'shin.L', 'shin.R', 'foot.L', 'foot.R',
];

// Attachment points. They take no keys: they follow the hand.
export const ATTACH_BONES = ['weapon.R', 'weapon.L'];

export const BONE_NAMES = [...POSED_BONES, ...ATTACH_BONES];

export const BONE_PARENT = {
  hips: null,
  spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck',
  'shoulder.L': 'chest', 'shoulder.R': 'chest',
  'upperArm.L': 'shoulder.L', 'upperArm.R': 'shoulder.R',
  'foreArm.L': 'upperArm.L', 'foreArm.R': 'upperArm.R',
  'hand.L': 'foreArm.L', 'hand.R': 'foreArm.R',
  'thigh.L': 'hips', 'thigh.R': 'hips',
  'shin.L': 'thigh.L', 'shin.R': 'thigh.R',
  'foot.L': 'shin.L', 'foot.R': 'shin.R',
  'weapon.L': 'hand.L', 'weapon.R': 'hand.R',
};

// Torso bones take Euler angles (absolute, character space). Limbs take a direction (absolute) and an optional twist.
export const TORSO_BONES = ['hips', 'spine', 'chest', 'neck', 'head'];

// Rest direction of each limb bone in the T-pose.
export const REST_DIR = {
  spine: [0, 1, 0], chest: [0, 1, 0], neck: [0, 1, 0], head: [0, 1, 0],
  'shoulder.L': [1, 0, 0], 'shoulder.R': [-1, 0, 0],
  'upperArm.L': [1, 0, 0], 'upperArm.R': [-1, 0, 0],
  'foreArm.L': [1, 0, 0], 'foreArm.R': [-1, 0, 0],
  'hand.L': [1, 0, 0], 'hand.R': [-1, 0, 0],
  'thigh.L': [0, -1, 0], 'thigh.R': [0, -1, 0],
  'shin.L': [0, -1, 0], 'shin.R': [0, -1, 0],
  'foot.L': [0, 0, 1], 'foot.R': [0, 0, 1],
};

// Rest local offsets in metres for a 1.7 m character (before scale). Parent-relative.
export const REST_OFFSET = {
  hips: [0, 0.95, 0],
  spine: [0, 0.1, 0], chest: [0, 0.15, 0], neck: [0, 0.2, 0], head: [0, 0.06, 0],
  'shoulder.L': [0.12, 0.1, 0], 'shoulder.R': [-0.12, 0.1, 0],
  'upperArm.L': [0.08, 0, 0], 'upperArm.R': [-0.08, 0, 0],
  'foreArm.L': [0.28, 0, 0], 'foreArm.R': [-0.28, 0, 0],
  'hand.L': [0.25, 0, 0], 'hand.R': [-0.25, 0, 0],
  'thigh.L': [0.1, 0, 0], 'thigh.R': [-0.1, 0, 0],
  'shin.L': [0, -0.45, 0], 'shin.R': [0, -0.45, 0],
  'foot.L': [0, -0.43, 0], 'foot.R': [0, -0.43, 0],
  'weapon.L': [0, 0, 0], 'weapon.R': [0, 0, 0],
};

// Mirror name: upperArm.L <-> upperArm.R. Bones without a side return themselves.
export const mirrorName = (name) => name.endsWith('.L') ? name.slice(0, -2) + '.R' : name.endsWith('.R') ? name.slice(0, -2) + '.L' : name;

// Name normalization for GLB imports: "upperArm.L", "upperArmL" and "upperarm_l" all match.
export const canonicalName = (name) => String(name).replace(/[\s._:-]/g, '').toLowerCase();
