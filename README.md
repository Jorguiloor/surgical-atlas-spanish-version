# Atlas Quirúrgico 3D — Catálogo Real de Instrumental

Aplicación web interactiva en **español** para la visualización, inspección anatómica y aprendizaje de **46 instrumentos quirúrgicos** en **3D PBR** (*Physically Based Rendering*), orientada a estudiantes de medicina, enfermería quirúrgica, instrumentación y personal de central de esterilización.

Entra al repositorio en GitHub ([https://github.com/Jorguiloor/surgical-atlas-spanish-version](https://jorguiloor.github.io/surgical-atlas-spanish-version/))

---

## Características principales

### 1. Catálogo clínico de 46 instrumentos en 10 categorías
- **Búsqueda y filtrado en tiempo real** por nombre, epónimo, categoría o indicación clínica.
- **10 tiempos quirúrgicos y especialidades:**
  - General - Diéresis y Corte
  - General - Hemostasia
  - General - Disección y Prensión
  - General - Separación
  - General - Síntesis y Aspiración
  - Laparoscopia
  - Ginecología y Obstetricia
  - Traumatología y Ortopedia
  - Cardiovascular y Vascular
  - Neurocirugía, ORL y Oftalmología
- **Ficha técnica clínica por instrumento:** Código (`INST-01` a `INST-46`), norma `ISO 7153-1`, longitud real en centímetros, epónimo, indicación y tiempo quirúrgico, morfología/acabado metálico y cuidados en central de esterilización.

### 2. Motor de renderizado 3D PBR (`Three.js r128`)
- **Iluminación de estudio fotográfico:** Entorno HDRI sintético (`createPhotoStudioEnvironment`) con lámpara cialítica cenital, tiras especulares laterales y paneles de contraste negativo, combinado con iluminación de 3 puntos (`HemisphereLight`, `keyLight` con sombras suaves `2048×2048`, `fillLight`, `rimLight`) y *tone mapping* `ACESFilmicToneMapping`.
- **Materiales PBR calibrados:** Acero inoxidable quirúrgico satinado y pulido espejo (`316L` / `420`), inserto de carburo de tungsteno dorado `24k` y moleteado de diamante, polímeros médicos aislantes, PTFE/Teflón y lentes ópticas translúcidas.
- **Gestión de memoria GPU:** Al cambiar de instrumento, `disposeObject3D` libera las geometrías anteriores para evitar fugas de memoria durante sesiones largas.

### 3. Modelado 3D anatómico y piezas destacadas
El visor cuenta con **24 constructores paramétricos (`BUILDERS`)** basados en *lofting* sin torsión (`createLoftedProfileGeometry`, `createChamferedBarGeometry`, `createScissorBladeGeometry`):
- **Mango de Bisturí N.º 3 (Hoja N.º 15) y N.º 4 (Hoja N.º 20):** Cuerpo Bard-Parker esculpido en 3D con 12 ranuras talladas hacia adentro, regla milimétrica láser (`0–6 cm`), espiga de bayoneta, hoja desmontable con ranura tipo cerradura (*keyhole*) y filo espejo.
- **Tijeras de Metzenbaum Curva y Mayo Recta:** Cinemática real de cruce en `X` a través de la articulación de media solapa (*half-lap*), tornillo central ranurado, grabado láser por modelo y perfil de 6 facetas con chaflán de lomo en Mayo.
- **Lápiz de Electrobisturí Monopolar (Simulador IEC 60601-2-2):** Cuerpo hexagonal texturizado con conector tripolar, espátula con camisa PTFE y **selector interactivo de botones** (clic en el panel HUD o directamente sobre el modelo 3D vía `Raycaster`):
  - **Botón Amarillo (`CUT`):** Onda sinusoidal continua de corte puro con arco de plasma dorado en la punta.
  - **Botón Azul (`COAG`):** Onda modulada en ráfagas de coagulación/hemostasia con fulguración azul pulsante.
- **Pinzas Hemostáticas (Kelly Curva, Mosquito Halsted Curva, Kocher, Rochester-Pean, Heaney):** Cruce en `X`, articulación *Box-Lock* con remache a ras, cremallera escalonada de 3 dientes y mandíbulas curvas en `"D"` con diferenciación física 3D (estriado solo en la mitad distal en **Kelly** vs. micro-estriado completo al 100% en **Mosquito**).
- **Espéculo Nasal de Killian:** Modelado a escala métrica real (`150 mm` totales, valvas cóncavas de `55 mm` con pared de `1.3 mm`, codo oblicuo a `118°`), doble ballesta interna en `"V"`, tuerca moleteada autoestática y mecanismo inverso (al apretar mangos, se abren las valvas).

### 4. Controles de inspección en el visor 3D
- **Presets de cámara macro:** `Vista General`, `Macro Punta (4x)`, `Articulación / Traba` y `Perfil / Curvatura` con interpolación suave.
- **Articulación interactiva:** Deslizador (`0%` a `100%`) y botón de alternancia para abrir/cerrar mandíbulas, desmontar hojas de bisturí, extender electrodos o comprimir resortes.
- **Entornos de estudio:** `Paño Estéril`, `Macro Oscuro` y `Mesa Mayo`.
- **Herramientas auxiliares:** Regla centimetrada dinámica sincronizada a la longitud del instrumento, rotación automática de estudio, modo malla topológica (*Wireframe*) y diseño adaptable para escritorio y móvil.

### 5. Ventana flotante PiP (`Entrega al Cirujano`)
- Reproductor en la esquina inferior derecha que enseña la **técnica correcta de pase quirúrgico** (Instrumentista → Cirujano): *Zona Neutra*, *Pase a Palma*, *Agarre Lápiz*, *Mango Primero*, *Cerrado / Bimanual*, *Control de Tubo*, *Laparoscopia* y *Óptica Delicada*.
- Carga automáticamente `videos/<id>.mp4` si existe, luego `videos/tech_<tecnica>.mp4`, y como respaldo muestra las **8 escenas fotorrealistas** de `videos/frames/tech_*.jpg` con animación suave, botón de pausa y botón para ampliar/reducir.

---

## Cómo funciona la arquitectura

```text
ATLAS INSTRUMENTAL/
├── atlas_3d_de_instrumental_quir_rgico.html   # Aplicación completa (UI + Motor Three.js + 46 fichas + 24 builders)
├── generate_delivery_videos.mjs               # Pipeline Node.js (Nano Banana 2.1 + Gemini Omni 1.2 Flash) para generar .mp4
├── models/
│   ├── bisturi_3.glb                          # Modelo GLB de referencia (bisturí #3)
│   └── bisturi_4.glb                          # Modelo GLB de referencia (bisturí #4)
└── videos/
    └── frames/                                # 8 escenas fotorrealistas de entrega quirúrgica (.jpg)
        ├── tech_neutral_zone.jpg
        ├── tech_ring_palm.jpg
        ├── tech_pencil_grip.jpg
        ├── tech_handle_first.jpg
        ├── tech_bimanual_closed.jpg
        ├── tech_tubing_control.jpg
        ├── tech_lap_shaft.jpg
        └── tech_lap_scope.jpg
```

### Flujo interno en el archivo HTML
1. **`INSTRUMENTS`:** Arreglo maestro con los 46 objetos clínicos (`id`, `code`, `name`, `eponym`, `category`, `lengthCm`, `builder`, `params`, `clinicalUse`, `anatomy`, `nursingCare`).
2. **Motor PBR (`scene`, `camera`, `renderer`, `OrbitControls`):** Inicializa el lienzo WebGL, el mapa de entorno HDRI y las texturas procedurales (`TEX`).
3. **Constructores (`BUILDERS`):** Cada instrumento invoca su función constructora (`buildScalpel`, `buildScissors`, `buildElectrosurgical`, `buildHemostat`, `buildSpeculum`, etc.), devolviendo `{ root, anchors, updateArticulation, defaultArticulation }`.
4. **`selectInstrument(inst)`:** Limpia y libera el modelo previo (`disposeObject3D`), construye el nuevo, actualiza la regla centimetrada, la ficha clínica, la ventana PiP y el simulador de botones si corresponde.

---

## Cómo ejecutar en local

Por políticas de seguridad de los navegadores (CORS), el visor debe abrirse desde un servidor HTTP local (no con doble clic directo como `file://`) para cargar correctamente imágenes, módulos y modelos `.glb`.

En PowerShell, dentro de la carpeta `ATLAS INSTRUMENTAL`:

```powershell
# Opción con Node.js
npx --yes serve -l 8766 .

# O con Python (si está instalado)
python -m http.server 8766
```

Luego abre en tu navegador: `http://localhost:8766/atlas_3d_de_instrumental_quir_rgico.html`

---

## Generación opcional de videos `.mp4` reales
El script `generate_delivery_videos.mjs` automatiza la generación de clips de 5 segundos (720p) con **Nano Banana 2.1** (`gemini-nano-banana-2.1`) + **Gemini Omni 1.2 Flash** (`gemini-omni-1.2-flash`) usando una clave de Google AI Studio con facturación activa (*Paid Tier*):

```powershell
$env:GEMINI_API_KEY="TU_CLAVE_CON_FACTURACION"
node generate_delivery_videos.mjs --mode techniques   # 8 videos base por técnica
node generate_delivery_videos.mjs --mode all          # 46 videos individuales
```

---

## Próximas mejoras planificadas
- [ ] Refinar el modelado 3D detallado del resto de familias (pinzas de disección Adson/DeBakey, Allis/Babcock/Foerster, portaagujas, separadores Balfour/Finochietto y laparoscopia) al mismo nivel de precisión que Bisturí, Tijeras, Electrobisturí, Kelly/Mosquito y Killian.
- [ ] Incorporar etiquetas anatómicas interactivas (hotspots 3D con partes de cada instrumento).
- [ ] Modo evaluación / quiz para identificar instrumental por morfología y función quirúrgica.
- [ ] Generar los clips `.mp4` reales de entrega al cirujano para el módulo PiP.
