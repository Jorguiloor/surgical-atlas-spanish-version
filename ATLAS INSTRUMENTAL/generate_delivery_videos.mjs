#!/usr/bin/env node
/**
 * Pipeline oficial de generación de videos de entrega quirúrgica (Instrumentista -> Cirujano)
 * Paso 1: Genera el fotograma inicial hiperrealista con Nano Banana 2.1 (gemini-nano-banana-2.1)
 * Paso 2: Sube el fotograma a la Gemini Files API
 * Paso 3: Anima el video fotograma a fotograma con Gemini Omni 1.2 Flash (gemini-omni-1.2-flash)
 *
 * Uso (PowerShell):
 *   $env:GEMINI_API_KEY="TU_CLAVE_DE_AI_STUDIO"
 *   node generate_delivery_videos.mjs --mode techniques         # 8 videos base por técnica (cubre los 46 instrumentos)
 *   node generate_delivery_videos.mjs --only bisturi-3,pinza-kelly
 *   node generate_delivery_videos.mjs --mode all                # Los 46 instrumentos individuales
 *   node generate_delivery_videos.mjs --dry-run                 # Previsualiza prompts sin gastar cuota
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HTML_PATH = path.join(__dirname, 'atlas_3d_de_instrumental_quir_rgico.html');
const VIDEOS_DIR = path.join(__dirname, 'videos');
const FRAMES_DIR = path.join(VIDEOS_DIR, 'frames');

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const UPLOAD_BASE = 'https://generativelanguage.googleapis.com/upload/v1beta/files';

const IMAGE_MODEL = 'gemini-nano-banana-2.1';
const VIDEO_MODEL = 'gemini-omni-1.2-flash';

const args = process.argv.slice(2);
const isDryRun = args.includes('--dry-run');
const modeIdx = args.indexOf('--mode');
const mode = modeIdx !== -1 ? args[modeIdx + 1] : 'techniques';
const onlyIdx = args.indexOf('--only');
const onlyIds = onlyIdx !== -1 ? args[onlyIdx + 1].split(',').map(s => s.trim()).filter(Boolean) : [];
const resIdx = args.indexOf('--resolution');
const resolution = resIdx !== -1 ? args[resIdx + 1] : '720p';

const API_KEY = process.env.GEMINI_API_KEY;

const TECHNIQUE_PROMPTS = {
  neutral_zone: {
    file: 'tech_neutral_zone',
    label: 'Bisturí en Zona Neutra',
    imagePrompt:
      'Photorealistic first-person POV over sterile blue surgical drape under operating room shadowless lamp. A scrub nurse wearing sterile cream latex gloves carefully places a stainless-steel surgical scalpel (#3 handle with #15 blade facing down) into a sterile metal kidney basin (neutral zone) while a surgeon\'s gloved hand waits nearby. Crisp 4K macro medical cinematography, natural depth of field, realistic reflections on surgical steel.',
    videoPrompt:
      'Use this image as the starting frame. Smooth, realistic 5-second medical demonstration: the scrub nurse\'s gloved hand gently sets the scalpel safely down into the sterile kidney basin with the blade pointing away, withdraws, and the surgeon\'s gloved hand calmly picks up the scalpel handle from the neutral zone without hand-to-hand contact. Steady tripod camera, photorealistic OR lighting.'
  },
  ring_palm: {
    file: 'tech_ring_palm',
    label: 'Pase firme a palma (Instrumental anillado)',
    imagePrompt:
      'Photorealistic first-person POV of a surgical scrub nurse wearing sterile latex gloves holding a closed curved stainless-steel Kelly hemostatic forceps by the box-lock joint, presenting the finger rings toward the waiting open sterile gloved palm of a surgeon over a teal surgical drape. Operating room overhead lighting, sharp metallic specular highlights, medical training film look.',
    videoPrompt:
      'Use this image as the starting frame. Smooth, realistic 5-second surgical instrument passing demonstration: the scrub nurse decisively places the finger rings of the curved hemostatic forceps firmly into the surgeon\'s open palm with the curved tip oriented correctly, the surgeon\'s fingers immediately slip into the rings and grasp it cleanly, and the nurse withdraws smoothly. Natural hand biomechanics, steady camera.'
  },
  pencil_grip: {
    file: 'tech_pencil_grip',
    label: 'Entrega vertical (Agarre tipo lápiz)',
    imagePrompt:
      'Photorealistic first-person POV of a sterile gloved scrub nurse holding stainless-steel Adson tissue forceps vertically near the joined proximal end, presenting the serrated grip body to a surgeon\'s waiting sterile gloved thumb and index finger over a blue surgical drape under bright operating room lights. Ultra-realistic medical photography.',
    videoPrompt:
      'Use this image as the starting frame. Smooth 5-second medical handover: the scrub nurse presents the tissue forceps smoothly into the surgeon\'s thumb and index finger in a natural pencil-grip position; the surgeon closes their fingers onto the serrated handle and lifts the forceps cleanly into working position while the nurse withdraws. Realistic motion, sharp focus.'
  },
  handle_first: {
    file: 'tech_handle_first',
    label: 'Separador manual (Mango primero)',
    imagePrompt:
      'Photorealistic first-person POV of a sterile gloved scrub nurse holding a polished stainless-steel Richardson surgical retractor by its curved blade end, extending the ergonomic knurled handle toward the waiting sterile gloved hand of a surgeon over a surgical drape. Authentic OR lighting, crisp steel reflections.',
    videoPrompt:
      'Use this image as the starting frame. Smooth 5-second surgical handover: the scrub nurse smoothly passes the stainless-steel retractor handle-first into the surgeon\'s waiting palm; the surgeon firmly wraps their fingers around the handle and takes control while the nurse releases the blade safely. Photorealistic medical training cinematography.'
  },
  bimanual_closed: {
    file: 'tech_bimanual_closed',
    label: 'Separador autoestático cerrado',
    imagePrompt:
      'Photorealistic first-person POV of a sterile gloved scrub nurse holding a closed stainless-steel Weitlaner self-retaining retractor with both hands over a sterile blue surgical drape, presenting the closed rings to a surgeon\'s waiting gloved hands. Sharp operating room lighting, realistic steel texture.',
    videoPrompt:
      'Use this image as the starting frame. Smooth 5-second surgical handover: the scrub nurse carefully transfers the closed self-retaining retractor into the surgeon\'s hands, ensuring the prongs remain safely closed during transfer; the surgeon grips the rings securely as the nurse withdraws. Steady camera, photorealistic lighting.'
  },
  tubing_control: {
    file: 'tech_tubing_control',
    label: 'Cánula de aspiración con control de tubo',
    imagePrompt:
      'Photorealistic first-person POV of a sterile gloved scrub nurse holding a stainless-steel Yankauer suction cannula with clear sterile suction tubing neatly coiled in the non-dominant hand, presenting the ergonomic handle toward the surgeon\'s waiting sterile gloved hand over a blue drape. Realistic OR cinematography.',
    videoPrompt:
      'Use this image as the starting frame. Smooth 5-second surgical handover: the scrub nurse hands the Yankauer suction cannula handle into the surgeon\'s palm while guiding the flexible suction tubing slack smoothly without pulling or snagging. Crisp focus, authentic OR lighting.'
  },
  lap_shaft: {
    file: 'tech_lap_shaft',
    label: 'Instrumental laparoscópico por la caña',
    imagePrompt:
      'Photorealistic first-person POV of a sterile gloved scrub nurse holding a long black insulated 5mm laparoscopic Maryland dissector by its mid-shaft, presenting the ergonomic pistol-grip handle toward a surgeon\'s waiting sterile gloved hand over a blue surgical drape. Realistic operating room lighting.',
    videoPrompt:
      'Use this image as the starting frame. Smooth 5-second laparoscopic handover: the scrub nurse smoothly passes the pistol-grip handle of the laparoscopic instrument into the surgeon\'s dominant hand while supporting the long insulated shaft horizontally until the surgeon has full control. Photorealistic medical cinematography.'
  },
  lap_scope: {
    file: 'tech_lap_scope',
    label: 'Óptica laparoscópica 30° (Bimanual)',
    imagePrompt:
      'Photorealistic first-person POV of a sterile gloved scrub nurse delicately supporting a rigid stainless-steel 30-degree laparoscope with both hands—one near the black eyepiece hub and one along the mid-shaft without touching the distal glass lens—passing it to a surgeon\'s waiting gloved hands over a sterile drape.',
    videoPrompt:
      'Use this image as the starting frame. Smooth, careful 5-second handover: the scrub nurse gently transfers the rigid laparoscope to the surgeon\'s gloved hands using two-handed support, keeping the distal optical lens completely untouched and protected. Crisp operating room lighting, steady camera.'
  }
};

const BUILDER_TO_TECH = {
  scalpel: 'neutral_zone',
  basin: 'neutral_zone',
  scissors: 'ring_palm',
  hemostat: 'ring_palm',
  needleHolder: 'ring_palm',
  grasperRing: 'ring_palm',
  towelClamp: 'ring_palm',
  vascularClamp: 'ring_palm',
  tenaculum: 'ring_palm',
  boneClamp: 'ring_palm',
  rongeur: 'ring_palm',
  thumbForceps: 'pencil_grip',
  bipolarForceps: 'pencil_grip',
  electrosurgical: 'pencil_grip',
  curette: 'pencil_grip',
  retractorHand: 'handle_first',
  mallet: 'handle_first',
  osteotome: 'handle_first',
  selfRetaining: 'bimanual_closed',
  speculum: 'bimanual_closed',
  suction: 'tubing_control',
  lapInstrument: 'lap_shaft',
  trocar: 'lap_shaft',
  lapScope: 'lap_scope'
};

function parseInstrumentsFromHtml() {
  const html = fs.readFileSync(HTML_PATH, 'utf8');
  const match = html.match(/const INSTRUMENTS = (\[[\s\S]*?\n    \]);/);
  if (!match) throw new Error('No se pudo localizar el arreglo INSTRUMENTS en el HTML.');
  // Evaluación controlada del literal JS de solo datos
  const fn = new Function(`return ${match[1]};`);
  return fn();
}

function buildInstrumentPrompts(inst) {
  const techKey = BUILDER_TO_TECH[inst.builder] || 'ring_palm';
  const base = TECHNIQUE_PROMPTS[techKey];
  const isNeutral = techKey === 'neutral_zone';

  const imagePrompt = isNeutral
    ? `Photorealistic first-person POV over a sterile blue surgical drape under operating room lights. A sterile gloved scrub nurse places a stainless-steel ${inst.name} (${inst.eponym}) safely into a sterile metal kidney basin (neutral zone) while a surgeon's gloved hand waits nearby. Accurate surgical steel geometry, crisp 4K medical photography.`
    : `Photorealistic first-person POV over a sterile blue surgical drape under operating room lights. A sterile gloved scrub nurse holds a stainless-steel ${inst.name} (${inst.eponym}) in the proper surgical handover orientation (${base.label}), presenting the handle/rings toward a surgeon's waiting sterile gloved hand. Accurate stainless-steel reflections, 4K medical cinematography.`;

  const videoPrompt = isNeutral
    ? `Use this image as the starting frame. Smooth 5-second realistic surgical handover: the scrub nurse carefully places the ${inst.name} into the sterile neutral zone tray with the sharp edge safely oriented away, withdraws, and the surgeon's gloved hand picks it up cleanly. Steady camera, photorealistic OR lighting.`
    : `Use this image as the starting frame. Smooth 5-second realistic surgical handover: the scrub nurse firmly and smoothly passes the ${inst.name} into the surgeon's waiting gloved hand (${base.label}); the surgeon grasps it immediately in working position while the nurse withdraws cleanly. Natural finger biomechanics, steady camera, photorealistic OR lighting.`;

  return { file: inst.id, label: inst.name, imagePrompt, videoPrompt };
}

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      'x-goog-api-key': API_KEY,
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} en ${url}: ${text.slice(0, 400)}`);
  }
  return text ? JSON.parse(text) : {};
}

async function pollInteraction(id, label) {
  for (let attempt = 1; attempt <= 120; attempt++) {
    const data = await apiFetch(`${API_BASE}/interactions/${id}`);
    const status = data.status;
    if (status === 'completed') return data;
    if (status === 'failed' || status === 'cancelled') {
      throw new Error(`Interacción ${id} (${label}) falló con estado: ${status}`);
    }
    process.stdout.write(`  ⏳ [${label}] estado=${status} (${attempt * 5}s)...\r`);
    await new Promise(r => setTimeout(r, 5000));
  }
  throw new Error(`Timeout esperando interacción ${id} (${label})`);
}

function extractMediaFromInteraction(interaction, wantedType) {
  const steps = interaction.steps || [];
  const outputs = interaction.outputs || [];
  const blocks = [
    ...outputs,
    ...steps.flatMap(s => s.content || s.outputs || [])
  ];
  return blocks.find(b => b && b.type === wantedType) || null;
}

async function generateFirstFrameWithNanoBanana(prompt, outPngPath) {
  console.log(`  🍌 Generando fotograma inicial con ${IMAGE_MODEL}...`);
  const interaction = await apiFetch(`${API_BASE}/interactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: IMAGE_MODEL,
      input: [{ type: 'text', text: prompt }],
      response_format: {
        type: 'image',
        aspect_ratio: '16:9',
        image_size: '1K',
        mime_type: 'image/png'
      }
    })
  });

  const completed = interaction.status === 'completed'
    ? interaction
    : await pollInteraction(interaction.id, 'Nano Banana');

  const imgBlock = extractMediaFromInteraction(completed, 'image');
  if (!imgBlock) throw new Error('Nano Banana no devolvió ningún bloque de imagen.');

  if (imgBlock.data) {
    fs.writeFileSync(outPngPath, Buffer.from(imgBlock.data, 'base64'));
  } else if (imgBlock.uri) {
    const dl = await fetch(imgBlock.uri, { headers: { 'x-goog-api-key': API_KEY } });
    if (!dl.ok) throw new Error(`Error descargando imagen: HTTP ${dl.status}`);
    fs.writeFileSync(outPngPath, Buffer.from(await dl.arrayBuffer()));
  } else {
    throw new Error('Bloque de imagen sin data ni uri.');
  }
  console.log(`  ✅ Fotograma guardado: ${path.relative(__dirname, outPngPath)}`);
}

async function uploadImageToFilesApi(pngPath) {
  const bytes = fs.readFileSync(pngPath);
  const res = await fetch(`${UPLOAD_BASE}?uploadType=media`, {
    method: 'POST',
    headers: {
      'x-goog-api-key': API_KEY,
      'Content-Type': 'image/png',
      'X-Goog-Upload-Protocol': 'raw'
    },
    body: bytes
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Error subiendo imagen a Files API: HTTP ${res.status} ${text.slice(0, 300)}`);
  const meta = JSON.parse(text);
  const fileObj = meta.file || meta;
  return fileObj.uri;
}

async function generateVideoWithOmniFlash(firstFrameUri, prompt, outMp4Path) {
  console.log(`  🎬 Animando video con ${VIDEO_MODEL} (${resolution}, 5s)...`);
  const interaction = await apiFetch(`${API_BASE}/interactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: VIDEO_MODEL,
      background: true,
      input: [
        { type: 'image', uri: firstFrameUri, mime_type: 'image/png' },
        { type: 'text', text: prompt }
      ],
      response_format: {
        type: 'video',
        delivery: 'uri',
        aspect_ratio: '16:9',
        resolution,
        duration: '5s'
      }
    })
  });

  const completed = interaction.status === 'completed'
    ? interaction
    : await pollInteraction(interaction.id, 'Omni Flash');
  process.stdout.write('\n');

  const vidBlock = extractMediaFromInteraction(completed, 'video');
  if (!vidBlock || (!vidBlock.uri && !vidBlock.data)) {
    throw new Error('Gemini Omni Flash no devolvió un bloque de video descargable.');
  }

  if (vidBlock.data) {
    fs.writeFileSync(outMp4Path, Buffer.from(vidBlock.data, 'base64'));
  } else {
    const dlUrl = vidBlock.uri.includes('?') ? `${vidBlock.uri}&alt=media` : `${vidBlock.uri}?alt=media`;
    const dl = await fetch(dlUrl, { headers: { 'x-goog-api-key': API_KEY } });
    if (!dl.ok) throw new Error(`Error descargando video MP4: HTTP ${dl.status}`);
    fs.writeFileSync(outMp4Path, Buffer.from(await dl.arrayBuffer()));
  }
  console.log(`  ✅ Video MP4 guardado: ${path.relative(__dirname, outMp4Path)}`);
}

async function main() {
  fs.mkdirSync(FRAMES_DIR, { recursive: true });
  const instruments = parseInstrumentsFromHtml();

  let jobs = [];
  if (onlyIds.length > 0) {
    jobs = instruments
      .filter(i => onlyIds.includes(i.id))
      .map(buildInstrumentPrompts);
  } else if (mode === 'all') {
    jobs = instruments.map(buildInstrumentPrompts);
  } else {
    jobs = Object.values(TECHNIQUE_PROMPTS);
  }

  console.log(`\n🚀 Pipeline Nano Banana 2.1 + Gemini Omni 1.2 Flash`);
  console.log(`   Modo: ${onlyIds.length ? `only (${onlyIds.join(', ')})` : mode} | Trabajos: ${jobs.length} | Resolución: ${resolution}`);

  if (isDryRun) {
    for (const j of jobs.slice(0, 5)) {
      console.log(`\n• [${j.file}] ${j.label}`);
      console.log(`  IMG: ${j.imagePrompt.slice(0, 120)}...`);
      console.log(`  VID: ${j.videoPrompt.slice(0, 120)}...`);
    }
    if (jobs.length > 5) console.log(`\n... y ${jobs.length - 5} trabajos más.`);
    console.log('\n✅ Dry-run completado sin errores.');
    return;
  }

  if (!API_KEY) {
    console.error('\n❌ Falta la variable de entorno GEMINI_API_KEY.');
    console.error('   En PowerShell ejecuta:\n   $env:GEMINI_API_KEY="TU_CLAVE_AQUI"\n   node generate_delivery_videos.mjs --mode techniques\n');
    process.exit(1);
  }

  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i];
    const pngPath = path.join(FRAMES_DIR, `${job.file}.png`);
    const mp4Path = path.join(VIDEOS_DIR, `${job.file}.mp4`);

    console.log(`\n[${i + 1}/${jobs.length}] ${job.label} (${job.file})`);
    if (fs.existsSync(mp4Path)) {
      console.log('  ⏭️  Ya existe, omitiendo.');
      continue;
    }

    if (!fs.existsSync(pngPath)) {
      await generateFirstFrameWithNanoBanana(job.imagePrompt, pngPath);
    } else {
      console.log('  ♻️  Reutilizando fotograma existente.');
    }

    const fileUri = await uploadImageToFilesApi(pngPath);
    await generateVideoWithOmniFlash(fileUri, job.videoPrompt, mp4Path);
  }

  console.log('\n🎉 Generación finalizada. Abre el Atlas 3D y los videos aparecerán automáticamente en la esquina.');
}

main().catch(err => {
  console.error('\n❌ Error en el pipeline:', err.message);
  process.exit(1);
});
