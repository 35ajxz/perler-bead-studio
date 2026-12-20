// 拼豆几何体与共享熔化/弯曲/翘曲着色器修改器
import * as THREE from 'three';
import { BEAD_CORNER_R, BEAD_HEIGHT, BEAD_INNER_R, BEAD_OUTER_R } from '../config.js';

let cachedBeadGeometry = null;

/** 生成带上下倒角圆角的空心拼豆几何体（y ∈ [0, BEAD_HEIGHT]） */
export function getBeadGeometry() {
  if (cachedBeadGeometry) return cachedBeadGeometry;

  const rIn = BEAD_INNER_R;
  const rOut = BEAD_OUTER_R;
  const h = BEAD_HEIGHT;
  const c = BEAD_CORNER_R;

  // 闭合截面点（绕 Y 轴旋转成圆筒）
  const pts = [
    new THREE.Vector2(rIn, 0.01),
    new THREE.Vector2(rIn + 0.018, 0),
    new THREE.Vector2(rOut - c, 0),
    new THREE.Vector2(rOut - c * 0.35, c * 0.2),
    new THREE.Vector2(rOut - c * 0.08, c * 0.6),
    new THREE.Vector2(rOut, c),
    new THREE.Vector2(rOut, h - c),
    new THREE.Vector2(rOut - c * 0.08, h - c * 0.6),
    new THREE.Vector2(rOut - c * 0.35, h - c * 0.2),
    new THREE.Vector2(rOut - c, h),
    new THREE.Vector2(rIn + 0.018, h),
    new THREE.Vector2(rIn, h - 0.018),
    new THREE.Vector2(rIn, 0.01),
  ];

  const geo = new THREE.LatheGeometry(pts, 20);
  geo.computeVertexNormals();
  cachedBeadGeometry = geo;
  return geo;
}

/** 创建共享的弯曲/翘曲 uniforms */
export function createBeadShaderUniforms() {
  return {
    uBendDir: { value: new THREE.Vector2(1, 0) },
    uBendStart: { value: 999.0 },
    uBendK: { value: 0.0 },
    uWarp: { value: 0.0 },
  };
}

/**
 * 为豆子材质注入熔化形变 + 弯曲/翘曲顶点着色器 + 熔化光泽/过热变色片元着色器
 * @param {THREE.Material} material
 * @param {object} opts { uniforms, isDepth?: boolean }
 */
export function applyBeadShaderMods(material, { uniforms, isDepth = false } = {}) {
  const rMid = ((BEAD_INNER_R + BEAD_OUTER_R) * 0.5).toFixed(4);
  const hStr = BEAD_HEIGHT.toFixed(4);

  material.customProgramCacheKey = () => (isDepth ? 'perler-bead-depth-v2' : 'perler-bead-phys-v2');

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBendDir = uniforms.uBendDir;
    shader.uniforms.uBendStart = uniforms.uBendStart;
    shader.uniforms.uBendK = uniforms.uBendK;
    shader.uniforms.uWarp = uniforms.uWarp;

    // 顶点着色器头部声明
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      /* glsl */ `
      #include <common>
      attribute float aMeltT;
      attribute float aMeltB;
      attribute float aPearl;
      attribute float aError;
      uniform vec2 uBendDir;
      uniform float uBendStart;
      uniform float uBendK;
      uniform float uWarp;
      varying float vMelt;
      varying float vPearl;
      varying float vError;
      `
    );

    // 熔化形变（在局部坐标下修改 transformed）
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      /* glsl */ `
      #include <begin_vertex>
      float bRadius = length(transformed.xz);
      vec2 bDir = bRadius > 1e-5 ? transformed.xz / bRadius : vec2(0.0);
      float bMeltMax = max(aMeltT, aMeltB);
      bool bInner = bRadius < ${rMid};
      float bHoleK = 1.0 - 0.94 * smoothstep(0.15, 1.28, bMeltMax);
      float bNewR = bInner
        ? max(0.008, bRadius * bHoleK)
        : bRadius * (1.0 + 0.10 * min(bMeltMax, 1.25));
      transformed.xz = bDir * bNewR;
      float bYN = transformed.y / ${hStr};
      // 正反两面熔化都会压扁豆高，底部仍贴板面
      float bSquash = clamp(0.22 * aMeltT + 0.22 * aMeltB, 0.0, 0.42);
      transformed.y = ${hStr} * (bYN * (1.0 - bSquash));
      vMelt = bMeltMax;
      vPearl = aPearl;
      vError = aError;
      `
    );

    // 在网格局部空间（应用 instanceMatrix 之后）做弯曲与翘曲
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      /* glsl */ `
      vec4 mvPosition = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      // 脱模卷曲/弯曲
      if (abs(uBendK) > 1e-4) {
        vec2 bProj = normalize(uBendDir);
        float u = dot(mvPosition.xz, bProj) - uBendStart;
        if (u > 0.0) {
          float theta = u * uBendK;
          float along = uBendStart + sin(theta) / uBendK;
          float perp = dot(mvPosition.xz, bProj);
          mvPosition.xz += bProj * (along - perp);
          mvPosition.y += (1.0 - cos(theta)) / uBendK;
        }
      }
      // 翘曲（四角轻微上翘）
      if (abs(uWarp) > 1e-4) {
        mvPosition.y += uWarp * dot(mvPosition.xz, mvPosition.xz) * 0.012;
      }
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;
      `
    );

    if (!isDepth) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying float vMelt;
        varying float vPearl;
        varying float vError;
        `
      );

      // 错色淡红描边 + 过热略焦棕 + 珠光高光微提亮
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        float overH = smoothstep(1.12, 1.5, vMelt);
        vec3 scorchCol = vec3(0.45, 0.30, 0.18);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.72 + scorchCol * 0.25, overH);
        // 轻微珠光感
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.12 + vec3(0.05), vPearl * 0.35);
        // 放错颜色提示（淡红脉冲提示）
        if (vError > 0.5) {
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.28, 0.32), 0.32);
        }
        `
      );

      // 熔化后表面更光滑
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
        #include <roughnessmap_fragment>
        roughnessFactor *= mix(1.0, 0.52, smoothstep(0.28, 1.0, vMelt));
        roughnessFactor = mix(roughnessFactor, 0.22, vPearl * 0.45);
        `
      );
    }
  };
  material.needsUpdate = true;
}

/** 创建带完整熔化/弯曲着色器的拼豆材质与深度阴影材质 */
export function createBeadMaterials() {
  const uniforms = createBeadShaderUniforms();

  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.38,
    metalness: 0.02,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
  });
  applyBeadShaderMods(material, { uniforms, isDepth: false });

  const depthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
  });
  applyBeadShaderMods(depthMaterial, { uniforms, isDepth: true });

  return { material, depthMaterial, uniforms };
}
