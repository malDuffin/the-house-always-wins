import type {
  Box3DModule,
  b3BodyId,
  b3WorldId,
  b3Quat,
  b3Vec3,
} from "box3d.js";

export type PhysBody = {
  id: string;
  body: b3BodyId;
  kind: "dice" | "chip" | "static" | "lever";
  half?: b3Vec3;
  radius?: number;
};

export type BodyTransform = {
  position: [number, number, number];
  quaternion: [number, number, number, number]; // x y z w
};

const IDENTITY_Q: b3Quat = { v: { x: 0, y: 0, z: 0 }, s: 1 };

export class PhysicsWorld {
  b3: Box3DModule;
  world: b3WorldId;
  bodies = new Map<string, PhysBody>();
  private accumulator = 0;
  readonly fixedDt = 1 / 60;

  constructor(b3: Box3DModule, world: b3WorldId) {
    this.b3 = b3;
    this.world = world;
  }

  static async create(): Promise<PhysicsWorld> {
    const Box3D = (await import("box3d.js/inline")).default;
    const b3 = await Box3D();
    const def = b3.b3DefaultWorldDef();
    def.gravity = { x: 0, y: -12, z: 0 };
    const world = b3.b3CreateWorld(def);
    const pw = new PhysicsWorld(b3, world);
    pw.createTable();
    return pw;
  }

  private shapeDef(friction = 0.55, restitution = 0.15, density = 1) {
    const def = this.b3.b3DefaultShapeDef();
    def.density = density;
    def.baseMaterial.friction = friction;
    def.baseMaterial.restitution = restitution;
    return def;
  }

  createTable() {
    // Felt surface
    this.addStaticBox("table", { x: 0, y: 0.72, z: 0 }, { x: 1.6, y: 0.06, z: 0.95 }, 0.7, 0.05);
    // Rails
    this.addStaticBox("rail-n", { x: 0, y: 0.82, z: -0.98 }, { x: 1.65, y: 0.08, z: 0.06 }, 0.4, 0.1);
    this.addStaticBox("rail-s", { x: 0, y: 0.82, z: 0.98 }, { x: 1.65, y: 0.08, z: 0.06 }, 0.4, 0.1);
    this.addStaticBox("rail-w", { x: -1.62, y: 0.82, z: 0 }, { x: 0.06, y: 0.08, z: 0.95 }, 0.4, 0.1);
    this.addStaticBox("rail-e", { x: 1.62, y: 0.82, z: 0 }, { x: 0.06, y: 0.08, z: 0.95 }, 0.4, 0.1);
    // Floor
    this.addStaticBox("floor", { x: 0, y: -0.05, z: 0 }, { x: 4, y: 0.05, z: 4 }, 0.8, 0.05);
  }

  addStaticBox(
    id: string,
    position: b3Vec3,
    half: b3Vec3,
    friction = 0.5,
    restitution = 0.1,
  ) {
    const bodyDef = this.b3.b3DefaultBodyDef();
    bodyDef.type = this.b3.b3BodyType.b3_staticBody;
    bodyDef.position = position;
    bodyDef.rotation = IDENTITY_Q;
    const body = this.b3.b3CreateBody(this.world, bodyDef);
    this.b3.b3CreateBoxShape(body, this.shapeDef(friction, restitution, 0), half.x, half.y, half.z);
    const entry: PhysBody = { id, body, kind: "static", half };
    this.bodies.set(id, entry);
    return entry;
  }

  addDice(id: string, position: b3Vec3) {
    const bodyDef = this.b3.b3DefaultBodyDef();
    bodyDef.type = this.b3.b3BodyType.b3_dynamicBody;
    bodyDef.position = position;
    bodyDef.rotation = IDENTITY_Q;
    bodyDef.linearDamping = 0.15;
    bodyDef.angularDamping = 0.12;
    const body = this.b3.b3CreateBody(this.world, bodyDef);
    const half = 0.07;
    this.b3.b3CreateBoxShape(body, this.shapeDef(0.45, 0.25, 0.8), half, half, half);
    const entry: PhysBody = {
      id,
      body,
      kind: "dice",
      half: { x: half, y: half, z: half },
    };
    this.bodies.set(id, entry);
    return entry;
  }

  addChip(id: string, position: b3Vec3, radius = 0.05) {
    const bodyDef = this.b3.b3DefaultBodyDef();
    bodyDef.type = this.b3.b3BodyType.b3_dynamicBody;
    bodyDef.position = position;
    bodyDef.rotation = IDENTITY_Q;
    bodyDef.linearDamping = 0.4;
    bodyDef.angularDamping = 0.5;
    const body = this.b3.b3CreateBody(this.world, bodyDef);
    // Approximate chip as thin box (stable on felt)
    this.b3.b3CreateBoxShape(
      body,
      this.shapeDef(0.65, 0.08, 0.6),
      radius,
      0.012,
      radius,
    );
    const entry: PhysBody = {
      id,
      body,
      kind: "chip",
      half: { x: radius, y: 0.012, z: radius },
      radius,
    };
    this.bodies.set(id, entry);
    return entry;
  }

  removeBody(id: string) {
    const entry = this.bodies.get(id);
    if (!entry) return;
    this.b3.b3DestroyBody(entry.body);
    this.bodies.delete(id);
  }

  setTransform(id: string, position: b3Vec3, rotation: b3Quat = IDENTITY_Q) {
    const entry = this.bodies.get(id);
    if (!entry) return;
    this.b3.b3Body_SetTransform(entry.body, position, rotation);
    this.b3.b3Body_SetLinearVelocity(entry.body, { x: 0, y: 0, z: 0 });
    this.b3.b3Body_SetAngularVelocity(entry.body, { x: 0, y: 0, z: 0 });
    this.b3.b3Body_SetAwake(entry.body, true);
  }

  applyImpulse(id: string, impulse: b3Vec3, point?: b3Vec3) {
    const entry = this.bodies.get(id);
    if (!entry) return;
    const mass = this.b3.b3Body_GetMass(entry.body) || 1;
    const scaled = { x: impulse.x * mass, y: impulse.y * mass, z: impulse.z * mass };
    if (point) {
      this.b3.b3Body_ApplyLinearImpulse(entry.body, scaled, point, true);
    } else {
      this.b3.b3Body_ApplyLinearImpulseToCenter(entry.body, scaled, true);
    }
  }

  applyAngularImpulse(id: string, impulse: b3Vec3) {
    const entry = this.bodies.get(id);
    if (!entry) return;
    const mass = this.b3.b3Body_GetMass(entry.body) || 1;
    this.b3.b3Body_ApplyAngularImpulse(
      entry.body,
      { x: impulse.x * mass, y: impulse.y * mass, z: impulse.z * mass },
      true,
    );
  }

  getTransform(id: string): BodyTransform | null {
    const entry = this.bodies.get(id);
    if (!entry) return null;
    const p = this.b3.b3Body_GetPosition(entry.body);
    const q = this.b3.b3Body_GetRotation(entry.body);
    return {
      position: [p.x, p.y, p.z],
      quaternion: [q.v.x, q.v.y, q.v.z, q.s],
    };
  }

  getLinearSpeed(id: string): number {
    const entry = this.bodies.get(id);
    if (!entry) return 0;
    const v = this.b3.b3Body_GetLinearVelocity(entry.body);
    return Math.hypot(v.x, v.y, v.z);
  }

  step(dt: number) {
    const cap = Math.min(dt, 0.05);
    this.accumulator += cap;
    let steps = 0;
    while (this.accumulator >= this.fixedDt && steps < 5) {
      this.b3.b3World_Step(this.world, this.fixedDt, 4);
      this.accumulator -= this.fixedDt;
      steps++;
    }
  }

  dispose() {
    for (const id of [...this.bodies.keys()]) {
      this.removeBody(id);
    }
    this.b3.b3DestroyWorld(this.world);
  }
}
