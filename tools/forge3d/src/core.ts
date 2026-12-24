import * as THREE from 'three';
import { Cape, type Ball } from './cape';
import { Trail } from './fx';
import { Hero } from './hero';
import { Rig, type Pose } from './rig';
import { Ula } from './sword';

/** Kahraman + kilic + pelerin: tek "oyuncu". */
export class Actor {
  readonly hero = new Hero();
  readonly ula = new Ula();
  readonly cape = new Cape();
  rig!: Rig;
  trail!: Trail;

  async init(scene: THREE.Scene): Promise<this> {
    await this.hero.init();
    scene.add(this.hero.root);
    this.cape.attach(scene);
    this.trail = new Trail(scene);
    this.ula.root.position.set(0.078, -0.03, 0);
    this.raw('rightHand').add(this.ula.root);
    this.rig = new Rig([this.hero.vita, this.hero.shino]);
    return this;
  }
  raw(n: any): THREE.Object3D {
    return this.hero.vita.humanoid.getRawBoneNode(n)!;
  }
  at(n: any, x = 0, y = 0, z = 0): THREE.Vector3 {
    return this.raw(n).localToWorld(new THREE.Vector3(x, y, z));
  }
  private balls(): Ball[] {
    const P = this.at.bind(this);
    const c = (a: THREE.Vector3, b: THREE.Vector3, r: number): Ball => ({ a, b, r });
    return [
      c(P('hips', 0, -0.05), P('spine', 0, 0.06), 0.155),
      c(P('chest'), P('upperChest', 0, 0.05), 0.135),
      c(P('leftShoulder', -0.06), P('leftUpperArm', -0.08), 0.1),
      c(P('rightShoulder', 0.06), P('rightUpperArm', 0.08), 0.1),
      ...(['left', 'right'] as const).flatMap((s) => [
        c(P(`${s}UpperLeg`), P(`${s}LowerLeg`), 0.1),
        c(P(`${s}LowerLeg`), P(`${s}Foot`), 0.075),
        c(P(`${s}UpperArm`), P(`${s}LowerArm`), 0.062),
      ]),
    ];
  }
  face(e: Record<string, number>): void {
    const m = this.hero.vita.expressionManager;
    if (!m) return;
    for (const k of ['blink', 'angry', 'happy', 'sad', 'relaxed', 'aa', 'ih', 'ou', 'ee', 'oh', 'surprised']) if (m.getExpression(k)) m.setValue(k, e[k] ?? 0);
  }
  advance(dt: number, p: Pose, at: THREE.Vector3, yaw: number): void {
    const { hero } = this;
    hero.root.position.copy(at);
    hero.root.rotation.y = yaw;
    this.rig.apply(p);
    hero.root.updateMatrixWorld(true);
    hero.update(dt);
    hero.root.updateMatrixWorld(true);
    const back = new THREE.Vector3(0, 0, 1).transformDirection(this.raw('upperChest').matrixWorld);
    this.cape.step(
      dt,
      (u) => {
        const a = Math.abs(u) * 2;
        return this.at('upperChest', u * 0.33, 0.082 - 0.012 * a * a, 0.1 - 0.03 * a * a);
      },
      back,
      this.balls(),
    );
  }
}
