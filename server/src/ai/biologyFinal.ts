import type { QuestPlan } from "./schemas";

/**
 * Pre-built "Biology Final" Boss Deck featuring interactive cellular respiration
 * and mitochondria flashcards across all three visual modes (svg occlusion, mermaid, image).
 */
export const BIOLOGY_FINAL_SUBJECT = "Biology Final";

const q = (prompt: string, options: string[], answerIndex: number, difficulty: number, explanation: string) =>
  ({ prompt, options, answerIndex, difficulty, explanation });

const MITOCHONDRION_OCCLUSION_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 180">' +
  '<ellipse cx="140" cy="88" rx="112" ry="58" fill="#9E2B25" stroke="#1E2340" stroke-width="3"/>' +
  '<ellipse cx="140" cy="88" rx="102" ry="48" fill="#F1E4C2" stroke="#1E2340" stroke-width="2"/>' +
  '<path d="M50 88 C60 88,62 50,74 50 S88 88,100 88 S114 126,126 126 S140 88,152 88 S166 50,178 50 S192 88,204 88 S216 120,230 88" fill="none" stroke="#3E8E7E" stroke-width="6" stroke-linecap="round"/>' +
  '<circle cx="96" cy="70" r="4" fill="#E2B340" stroke="#1E2340" stroke-width="1"/>' +
  '<circle cx="164" cy="105" r="4" fill="#E2B340" stroke="#1E2340" stroke-width="1"/>' +
  '<line x1="72" y1="32" x2="88" y2="42" stroke="#1E2340" stroke-width="1.5"/>' +
  '<text x="68" y="25" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="bold" fill="#1E2340" class="occlusion-label">Outer membrane</text>' +
  '<line x1="178" y1="50" x2="196" y2="28" stroke="#1E2340" stroke-width="1.5"/>' +
  '<text x="206" y="22" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="bold" fill="#1E2340" class="occlusion-label">Cristae</text>' +
  '<line x1="140" y1="120" x2="140" y2="156" stroke="#1E2340" stroke-width="1.5"/>' +
  '<text x="140" y="170" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="bold" fill="#1E2340" class="occlusion-label">Mitochondrial matrix</text>' +
  "</svg>";

const CHEMIOSMOSIS_OCCLUSION_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 180">' +
  '<rect x="12" y="72" width="256" height="24" rx="4" fill="#E2B340" stroke="#1E2340" stroke-width="2"/>' +
  '<rect x="122" y="54" width="36" height="60" rx="8" fill="#3E8E7E" stroke="#1E2340" stroke-width="2"/>' +
  '<path d="M140 24 V142" stroke="#9E2B25" stroke-width="3.5"/>' +
  '<polygon points="133,138 140,150 147,138" fill="#9E2B25"/>' +
  '<circle cx="48" cy="36" r="10" fill="#8FB0BE" stroke="#1E2340" stroke-width="1.5"/>' +
  '<text x="48" y="40" text-anchor="middle" font-family="sans-serif" font-size="10" font-weight="bold" fill="#1E2340">H+</text>' +
  '<circle cx="88" cy="42" r="10" fill="#8FB0BE" stroke="#1E2340" stroke-width="1.5"/>' +
  '<text x="88" y="46" text-anchor="middle" font-family="sans-serif" font-size="10" font-weight="bold" fill="#1E2340">H+</text>' +
  '<text x="206" y="34" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="bold" fill="#1E2340" class="occlusion-label">H+ gradient</text>' +
  '<text x="206" y="88" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="bold" fill="#1E2340" class="occlusion-label">ATP synthase</text>' +
  '<rect x="184" y="132" width="64" height="26" rx="13" fill="#E2B340" stroke="#1E2340" stroke-width="2"/>' +
  '<text x="216" y="149" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="bold" fill="#1E2340" class="occlusion-label">ATP</text>' +
  '<text x="72" y="152" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#1E2340">ADP + Pi →</text>' +
  "</svg>";

const FERMENTATION_OCCLUSION_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 180">' +
  '<rect x="18" y="64" width="68" height="36" rx="8" fill="#8FB0BE" stroke="#1E2340" stroke-width="2"/>' +
  '<text x="52" y="86" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="bold" fill="#1E2340">Glucose</text>' +
  '<path d="M88 82 H120" stroke="#1E2340" stroke-width="2.5"/>' +
  '<polygon points="118,76 128,82 118,88" fill="#1E2340"/>' +
  '<rect x="130" y="64" width="68" height="36" rx="8" fill="#E2B340" stroke="#1E2340" stroke-width="2"/>' +
  '<text x="164" y="86" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="bold" fill="#1E2340" class="occlusion-label">2 Pyruvate</text>' +
  '<path d="M198 72 L222 44" stroke="#3E8E7E" stroke-width="2.5"/>' +
  '<path d="M198 92 L222 122" stroke="#9E2B25" stroke-width="2.5"/>' +
  '<text x="234" y="38" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="bold" fill="#1E2340" class="occlusion-label">Ethanol + CO2</text>' +
  '<text x="234" y="138" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="bold" fill="#1E2340" class="occlusion-label">Lactic acid</text>' +
  '<text x="140" y="168" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#1E2340">Net yield without O2: 2 ATP</text>' +
  "</svg>";

const ATP_CYCLE_OCCLUSION_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 180">' +
  '<rect x="24" y="66" width="76" height="40" rx="10" fill="#E2B340" stroke="#1E2340" stroke-width="2"/>' +
  '<text x="62" y="90" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="bold" fill="#1E2340" class="occlusion-label">ATP</text>' +
  '<rect x="180" y="66" width="76" height="40" rx="10" fill="#8FB0BE" stroke="#1E2340" stroke-width="2"/>' +
  '<text x="218" y="90" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="bold" fill="#1E2340" class="occlusion-label">ADP + Pi</text>' +
  '<path d="M96 58 Q140 20 184 58" fill="none" stroke="#9E2B25" stroke-width="3"/>' +
  '<polygon points="180,50 188,61 175,60" fill="#9E2B25"/>' +
  '<text x="140" y="28" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="bold" fill="#1E2340" class="occlusion-label">Energy for work</text>' +
  '<path d="M184 114 Q140 152 96 114" fill="none" stroke="#3E8E7E" stroke-width="3"/>' +
  '<polygon points="100,122 92,111 105,112" fill="#3E8E7E"/>' +
  '<text x="140" y="162" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="bold" fill="#1E2340" class="occlusion-label">Cell respiration</text>' +
  "</svg>";

export const BIOLOGY_FINAL_QUEST: QuestPlan = {
  worlds: [
    {
      name: "Cellular Respiration Realm",
      biome: "mountain",
      topics: [
        {
          name: "Mitochondria & Respiration",
          summary: "Mitochondrial anatomy, glycolysis, the Krebs cycle, and ATP yield.",
          cards: [
            {
              front: "Identify the three labeled regions of the mitochondrion",
              back: "The smooth outer membrane encloses the organelle, the folded inner membrane forms cristae for ATP synthesis, and the central matrix houses Krebs cycle enzymes.",
              cue: "🔋",
              visual: {
                type: "svg",
                query: "mitochondrion structure diagram",
                svg: MITOCHONDRION_OCCLUSION_SVG,
                mermaid: "",
              },
            },
            {
              front: "Three stages of aerobic cellular respiration",
              back: "Glycolysis (cytosol) yields 2 pyruvate and 2 ATP; the Krebs cycle (matrix) loads NADH/FADH2; oxidative phosphorylation (cristae) produces ~32-34 ATP.",
              cue: "⚡",
              visual: {
                type: "mermaid",
                query: "cellular respiration stages diagram",
                svg: "",
                mermaid: [
                  "flowchart LR",
                  '  G["Glucose (6C)"] -->|"Glycolysis\\nCytosol (+2 ATP)"| P["2 Pyruvate (3C)"]',
                  '  P -->|"Krebs Cycle\\nMatrix (+2 ATP)"| E["NADH & FADH2"]',
                  '  E -->|"Oxidative Phos.\\nCristae (+32 ATP)"| A["CO2 + H2O + ~36 ATP"]',
                ].join("\n"),
              },
            },
            {
              front: "How the Krebs (Citric Acid) cycle harvests energy",
              back: "Acetyl-CoA (2C) combines with oxaloacetate (4C) to form citrate (6C), releasing 2 CO2, 3 NADH, 1 FADH2, and 1 ATP per turn while regenerating oxaloacetate.",
              cue: "🔄",
              visual: {
                type: "mermaid",
                query: "krebs cycle diagram",
                svg: "",
                mermaid: [
                  "flowchart TD",
                  '  Ac["Acetyl-CoA (2C)"] --> Cit["Citrate (6C)"]',
                  '  Cit -->|"Releases CO2 + NADH"| Ket["Alpha-Ketoglutarate (5C)"]',
                  '  Ket -->|"Releases CO2 + NADH + ATP"| Mal["Malate (4C)"]',
                  '  Mal -->|"Generates FADH2 + NADH"| Oxa["Oxaloacetate (4C)"]',
                  "  Oxa --> Cit",
                ].join("\n"),
              },
            },
            {
              front: "Chemiosmosis and ATP synthase",
              back: "An H+ gradient across the inner mitochondrial membrane powers ATP synthase, phosphorylating ADP + Pi into ATP as protons flow back into the matrix.",
              cue: "⚙️",
              visual: {
                type: "svg",
                query: "chemiosmosis ATP synthase diagram",
                svg: CHEMIOSMOSIS_OCCLUSION_SVG,
                mermaid: "",
              },
            },
            {
              front: "Mitochondrial ultrastructure & endosymbiosis",
              back: "Mitochondria have a double membrane, circular DNA, and 70S ribosomes — evidence they evolved from ancestral aerobic prokaryotes.",
              cue: "🧬",
              visual: {
                type: "image",
                imageKind: "diagram",
                query: "Mitochondrion diagram",
                svg: "",
                mermaid: "",
              },
            },
            {
              front: "Overall balanced equation for aerobic respiration",
              back: "C6H12O6 + 6 O2 → 6 CO2 + 6 H2O + energy (~36-38 ATP), coupling glucose oxidation with oxygen reduction.",
              cue: "🫁",
              visual: {
                type: "image",
                imageKind: "diagram",
                query: "cellular respiration diagram",
                svg: "",
                mermaid: "",
              },
            },
          ],
          questions: [
            q("Where does glycolysis take place inside a eukaryotic cell?", ["Mitochondrial matrix", "Cytosol", "Inner membrane cristae", "Nucleus"], 1, 1, "Glycolysis occurs in the cytosol and does not require oxygen or mitochondria."),
            q("Why is the inner mitochondrial membrane folded into cristae?", ["To store glucose", "To increase surface area for ETC complexes and ATP synthase", "To block oxygen entry", "To replicate nuclear DNA"], 1, 2, "Greater membrane surface area allows far more electron transport chains and ATP synthase enzymes."),
            q("Which molecule enters the Krebs cycle after pyruvate oxidation?", ["Glucose", "Acetyl-CoA", "Lactic acid", "Oxygen"], 1, 1, "Pyruvate is decarboxylated and linked to Coenzyme A to form 2-carbon Acetyl-CoA."),
            q("In which mitochondrial compartment are the enzymes of the Krebs cycle dissolved?", ["Intermembrane space", "Outer membrane", "Mitochondrial matrix", "Cytosol"], 2, 1, "The matrix contains the soluble enzymes of pyruvate oxidation and the Krebs cycle."),
            q("How many net ATP molecules are produced directly by glycolysis per molecule of glucose?", ["2 ATP", "8 ATP", "32 ATP", "38 ATP"], 0, 2, "Glycolysis invests 2 ATP and generates 4 ATP, leaving a net gain of 2 ATP (plus 2 NADH)."),
            q("What directly drives the rotation of ATP synthase during chemiosmosis?", ["Hydrolysis of glucose", "Flow of H+ down its electrochemical gradient", "Release of CO2 from citrate", "Active transport of NADH"], 1, 3, "Protons diffuse from the high-concentration intermembrane space back into the matrix through ATP synthase."),
            q("Which evidence supports the endosymbiotic origin of mitochondria?", ["They contain cellulose walls", "They possess circular DNA and 70S ribosomes", "They perform photosynthesis", "They divide only by mitosis"], 1, 3, "Mitochondrial circular DNA and bacterial-type ribosomes point to a prokaryotic ancestor."),
            q("Per glucose molecule, which stage yields the largest share of ATP?", ["Glycolysis", "Pyruvate link reaction", "Krebs cycle substrate-level phosphorylation", "Oxidative phosphorylation"], 3, 2, "Oxidative phosphorylation (ETC + chemiosmosis) generates ~32–34 of the ~36–38 total ATP."),
          ],
        },
        {
          name: "Electron Transport Citadel",
          summary: "Electron carriers, oxygen as the final acceptor, and anaerobic fermentation.",
          cards: [
            {
              front: "Electron transport chain (ETC) flow",
              back: "NADH and FADH2 donate high-energy electrons through Complexes I–IV to O2, pumping H+ into the intermembrane space to power ATP synthesis.",
              cue: "🔌",
              visual: {
                type: "mermaid",
                query: "electron transport chain diagram",
                svg: "",
                mermaid: [
                  "flowchart LR",
                  '  N["NADH / FADH2"] --> C1["Complexes I-IV"] --> O["1/2 O2 + 2 H+ --> H2O"]',
                  '  C1 -->|"Pumps H+"| G["Intermembrane H+ Gradient"] --> S["ATP Synthase --> ATP"]',
                ].join("\n"),
              },
            },
            {
              front: "Anaerobic fermentation pathways",
              back: "Without oxygen, cells regenerate NAD+ from NADH so glycolysis can continue, producing lactic acid (animals) or ethanol + CO2 (yeast) for 2 net ATP.",
              cue: "🍞",
              visual: {
                type: "svg",
                query: "fermentation pathways diagram",
                svg: FERMENTATION_OCCLUSION_SVG,
                mermaid: "",
              },
            },
            {
              front: "Adenosine triphosphate (ATP) energy currency",
              back: "ATP stores chemical energy in its high-energy terminal phosphate bond, fueling active transport, biosynthesis, and muscle contraction.",
              cue: "💥",
              visual: {
                type: "image",
                imageKind: "diagram",
                query: "adenosine triphosphate structure",
                svg: "",
                mermaid: "",
              },
            },
            {
              front: "Yeast fermentation in baking and brewing",
              back: "Yeast cells perform alcoholic fermentation when oxygen is scarce, releasing CO2 bubbles that leaven bread dough.",
              cue: "🥐",
              visual: {
                type: "image",
                imageKind: "photo",
                query: "bread dough rising",
                svg: "",
                mermaid: "",
              },
            },
          ],
          questions: [
            q("What serves as the final electron acceptor at the end of the mitochondrial electron transport chain?", ["NAD+", "CO2", "Oxygen (O2)", "Pyruvate"], 2, 1, "Oxygen accepts electrons and combines with H+ to form water (H2O)."),
            q("Why does fermentation occur when oxygen is unavailable?", ["To make extra FADH2", "To regenerate NAD+ so glycolysis can keep making 2 ATP", "To speed up the Krebs cycle", "To pump protons into the matrix"], 1, 2, "Without NAD+ regeneration, glycolysis stalls; fermentation oxidizes NADH back to NAD+."),
            q("If a poison blocks Complex IV of the ETC, what happens immediately to oxygen consumption and ATP output?", ["Both increase", "Oxygen consumption stops and ATP production plummets", "Only glycolysis stops", "Pyruvate turns into glucose"], 1, 3, "Blocking electron transfer to O2 halts the proton gradient and oxidative phosphorylation."),
            q("Which gas is released during alcoholic fermentation in yeast?", ["Oxygen", "Nitrogen", "Carbon dioxide", "Hydrogen"], 2, 1, "Pyruvate is converted to acetaldehyde (+ CO2) and then ethanol."),
            q("During vigorous sprinting, human muscle cells accumulate…", ["Ethanol", "Lactic acid", "Chlorophyll", "Cellulose"], 1, 1, "Muscle cells reduce pyruvate to lactate when oxygen delivery lags behind ATP demand."),
            q("Which carrier delivers electrons at a slightly lower energy level, entering at Complex II?", ["NADH", "FADH2", "ATP", "Acetyl-CoA"], 1, 2, "FADH2 enters at Complex II (succinate dehydrogenase), pumping fewer protons than NADH."),
            q("What happens to the intermembrane space pH during active aerobic respiration?", ["It rises (becomes more basic)", "It drops (becomes more acidic)", "It stays neutral at 7.0", "It matches the cytosol exactly"], 1, 3, "Pumping H+ protons into the intermembrane space lowers its pH relative to the matrix."),
            q("Why does cyanide kill cells rapidly?", ["It dissolves the cell wall", "It inhibits cytochrome c oxidase (Complex IV) in mitochondria", "It destroys ribosomes", "It converts glucose to starch"], 1, 3, "Inhibiting Complex IV halts aerobic ATP synthesis across vital tissues."),
          ],
        },
      ],
    },
    {
      name: "Bioenergetics Sanctuary",
      biome: "castle",
      topics: [
        {
          name: "ATP & Metabolic Coupling",
          summary: "The ATP/ADP cycle and how photosynthesis feeds cellular respiration.",
          cards: [
            {
              front: "The ATP / ADP energy coupling cycle",
              back: "Cellular respiration recharges ADP + Pi into ATP; hydrolysis of ATP releases energy to drive endergonic cellular work.",
              cue: "🔁",
              visual: {
                type: "svg",
                query: "ATP ADP cycle diagram",
                svg: ATP_CYCLE_OCCLUSION_SVG,
                mermaid: "",
              },
            },
            {
              front: "Global carbon and energy link: chloroplasts & mitochondria",
              back: "Photosynthesis captures sunlight to turn CO2 + H2O into glucose + O2, which mitochondria oxidize back into CO2 + H2O to generate ATP.",
              cue: "🌿",
              visual: {
                type: "mermaid",
                query: "photosynthesis and cellular respiration cycle",
                svg: "",
                mermaid: [
                  "flowchart LR",
                  '  C["Chloroplast\\n(Light Energy)"] -->|"Glucose + O2"| M["Mitochondrion\\n(Respiration)"]',
                  '  M -->|"CO2 + H2O"| C',
                  '  M -->|"Powers cell work"| ATP["~36 ATP"]',
                ].join("\n"),
              },
            },
            {
              front: "Allosteric regulation by phosphofructokinase (PFK)",
              back: "High ATP and citrate inhibit PFK to slow glycolysis when energy is abundant; AMP activates PFK when cellular energy drops.",
              cue: "🎛️",
              visual: {
                type: "image",
                imageKind: "diagram",
                query: "glycolysis diagram",
                svg: "",
                mermaid: "",
              },
            },
            {
              front: "Brown adipose tissue & uncoupling (UCP1)",
              back: "Uncoupling proteins let H+ bypass ATP synthase so proton-motive energy is released as heat instead of ATP.",
              cue: "🔥",
              visual: {
                type: "image",
                imageKind: "diagram",
                query: "thermogenesis mitochondria diagram",
                svg: "",
                mermaid: "",
              },
            },
          ],
          questions: [
            q("When ATP is hydrolyzed to ADP + Pi, energy is…", ["Absorbed from light", "Released to power cellular work", "Stored inside glucose", "Lost only as CO2"], 1, 1, "Breaking the terminal phosphoanhydride bond releases free energy for coupled reactions."),
            q("How are the overall equations of photosynthesis and aerobic respiration related?", ["They are identical", "The products of one are the reactants of the other", "Both consume oxygen", "Both happen only in animal cells"], 1, 1, "Photosynthesis produces glucose + O2 from CO2 + H2O; respiration does the reverse."),
            q("High levels of ATP inhibit phosphofructokinase (PFK). This is an example of…", ["Competitive substrate activation", "Negative feedback regulation", "Osmotic lysis", "Alcoholic fermentation"], 1, 2, "Feedback inhibition prevents the cell from wasting glucose when ATP is plentiful."),
            q("What is the effect of an uncoupling agent that makes the inner mitochondrial membrane leaky to H+?", ["ATP synthesis stops while O2 consumption and heat rise", "Glycolysis stops immediately", "NADH builds up and halts the ETC", "Mitochondria gain a cell wall"], 1, 3, "Without a proton gradient, electrons still flow to O2, releasing free energy as heat instead of ATP."),
            q("Which molecule signals low cellular energy and stimulates PFK?", ["Citrate", "AMP", "ATP", "Lactate"], 1, 2, "High AMP means ATP has been depleted, activating glycolysis."),
            q("Which organelle is shared by both plants and animals to convert glucose energy into ATP?", ["Chloroplast", "Central vacuole", "Mitochondrion", "Cell wall"], 1, 1, "Both plant and animal cells rely on mitochondria for aerobic respiration."),
            q("During substrate-level phosphorylation, ATP is formed by…", ["Spinning ATP synthase with a proton gradient", "Direct transfer of a phosphate group from a substrate to ADP", "Photolysis of water", "Breaking peptide bonds"], 1, 2, "Glycolysis and the Krebs cycle make a small amount of ATP directly from phosphorylated intermediates."),
            q("Why do germinating seeds consume more oxygen than dormant seeds?", ["They are photosynthesizing rapidly", "Rapid growth requires high aerobic respiration and ATP", "Their cell walls are dissolving", "They switch exclusively to fermentation"], 1, 2, "Active biosynthesis and cell division demand continuous oxidative phosphorylation."),
          ],
        },
      ],
    },
  ],
};
