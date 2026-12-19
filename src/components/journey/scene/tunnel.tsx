"use client";

import { useEffect, useMemo } from "react";
import { useTexture } from "@react-three/drei";
import { MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector2, type Texture } from "three";
import type { TunnelChunk } from "@/lib/journey/tunnel-geometry";

/**
 * Sand-and-soil walls (BRIEF.md §5 Beat 3): Poly Haven dirt_floor on the walls, coast_sand_04 on
 * the floor, sampled triplanar in world space so carved niches and side chambers never stretch the
 * diffuse; strata come from vertex colours. Normal map uses the tube's own UVs.
 */
export function useTunnelMaterial(small: boolean) {
  const size = small ? 512 : 1024;
  const [dirt, dirtNor, sand, dirtRough] = useTexture([
    `/tex/dirt_floor_diff-${size}.webp`,
    `/tex/dirt_floor_nor-${size}.webp`,
    `/tex/coast_sand_04_diff-${size}.webp`,
    `/tex/dirt_floor_rough-${size}.webp`,
  ]);

  const material = useMemo(() => {
    for (const t of [dirt, dirtNor, sand, dirtRough] as Texture[]) {
      t.wrapS = t.wrapT = RepeatWrapping;
      t.anisotropy = 4;
    }
    dirt.colorSpace = SRGBColorSpace;
    sand.colorSpace = SRGBColorSpace;

    const m = new MeshStandardMaterial({
      map: dirt,
      normalMap: dirtNor,
      normalScale: new Vector2(1.1, 1.1),
      roughnessMap: dirtRough,
      roughness: 1,
      vertexColors: true,
      color: "#bfae98",
    });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.sandMap = { value: sand };
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute float aFloor;\nvarying float vFloor;\nvarying vec3 vWPos;\nvarying vec3 vWNor;",
        )
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNor = normalize(mat3(modelMatrix) * objectNormal);\nvFloor = aFloor;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
uniform sampler2D sandMap;
varying float vFloor; varying vec3 vWPos; varying vec3 vWNor;
vec4 tri(sampler2D t, vec3 p, vec3 n) {
  vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z);
  return texture2D(t, p.zy) * w.x + texture2D(t, p.xz) * w.y + texture2D(t, p.xy) * w.z;
}`,
        )
        .replace(
          "#include <map_fragment>",
          `vec3 tp = vWPos * 0.42;
vec3 tn = normalize(vWNor);
vec4 dirtC = tri(map, tp, tn);
// pull the dirt toward a sandy umber: the Poly Haven map runs a little red for this world
dirtC.rgb = mix(vec3(dot(dirtC.rgb, vec3(0.3, 0.59, 0.11))), dirtC.rgb, 0.55) * vec3(1.0, 0.97, 0.9);
vec4 sandC = tri(sandMap, tp * 1.25, tn);
diffuseColor *= mix(dirtC, sandC * vec4(1.05, 0.98, 0.9, 1.0), vFloor);`,
        );
    };
    return m;
  }, [dirt, dirtNor, sand, dirtRough]);

  useEffect(() => () => material.dispose(), [material]);
  return material;
}

export function Tunnel({ chunks, small }: { chunks: TunnelChunk[]; small: boolean }) {
  const material = useTunnelMaterial(small);
  useEffect(() => () => chunks.forEach((c) => c.geometry.dispose()), [chunks]);
  return (
    <group name="tunnel-walls">
      {chunks.map((c, i) => (
        <mesh key={i} geometry={c.geometry} material={material} />
      ))}
    </group>
  );
}
