<p align="center"><img src="assets/claimfault-banner.svg" alt="ClaimFault Lab — browser-native RAG failure investigation, evidence tracing and claim analysis" width="100%"></p>

<p align="center">
  <strong>Investigate why AI answers fail — without an API key, backend, or mandatory model download.</strong>
</p>

<p align="center">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-browser%20native-F7DF1E?style=flat-square&logo=javascript&logoColor=black">
  <img alt="Architecture" src="https://img.shields.io/badge/Architecture-local%20first-92C66C?style=flat-square">
  <img alt="Evaluation" src="https://img.shields.io/badge/Evaluation-RAGTruth%20test%20slice-245E4F?style=flat-square">
  <img alt="Release" src="https://img.shields.io/badge/Release-v3%20prototype-8A8A8A?style=flat-square">
</p>

<p align="center"><a href="https://eshablink.github.io/claimfault-lab/"><strong>▶ Open the live interactive lab</strong></a> &nbsp;·&nbsp; No sign-in required</p>

## Why ClaimFault Lab?

Rather than generating another fluent answer, ClaimFault Lab helps a reviewer inspect where an existing answer loses its evidence. Load a fictional sample in seconds, or paste your own sources and answer. Inspect the retrieved chunks, check claims against actual sentences, and remove evidence to see which heuristic verdicts change.

| Workflow | What the reviewer can test |
|---|---|
| **Retrieve** | BM25, chunk size and top-k controls |
| **Dissect** | Claim-level source sentence and lexical support score |
| **Diagnose** | Conflict hints, likely retrieval misses and unverified claims |
| **Stress-test** | Leave-one-out evidence removal and numeric/negation edits |
| **Validate** | Re-run the synthetic and external test evaluation; inspect errors |
| **Export** | JSON report with inputs, configuration, evidence and findings |

**Project status:** V3 browser-tested diagnostic prototype. The external public benchmark reveals low precision; the current checker is a baseline, not a reliable fact-checker. Optional generation is experimental. NLI verification is planned, not implemented.

> The banner is an original product illustration, not a screenshot or simulated result.

## Try the project

Open the [live demo](https://eshablink.github.io/claimfault-lab/), choose an authored synthetic case or paste your own question, answer, and source documents. The main audit is deterministic and executes locally, without paid APIs, an LLM, API keys, or a backend. The app supports text, Markdown, CSV, and JSON as plain text (up to 20 documents, 250,000 characters total). It does not parse PDF files or structured tables.

- BM25 lexical retrieval with configurable chunk size and top-k.
- Exact source sentence inspection, lexical coverage, numeric and negation hints.
- Possible retrieval miss vs conflict hint vs unverified vs supported signal. These are heuristic diagnostic leads, not proven causal labels.
- Counterfactual retrieval window sweep and leave-one-out source removal.
- Numeric/negation mutations of a claim to probe fragility.
- Exported JSON with input data, settings, claims and source evidence. Reports contain the full source text; share carefully.
- In-browser, reproducible validation with external test annotations, group-bootstrap uncertainty, a threshold sweep, and inspectable false positives/negatives.

All sample claims, source documents and example answers in the investigation workspace are fictional authored demonstrations, not sampled live LLM generations. Model generation is an experimental, collapsed optional feature; its real download and inference have not been verified. It is not needed to use or evaluate the product.

## Method

1. Sentence-aware chunking, then BM25 scores on normalized content-word tokens. Zero-score chunks are not retrieved.
2. For each answer sentence, calculate lexical coverage against each source sentence: unique shared normalized claim terms divided by unique normalized claim terms. Normalization is lowercasing, stopword removal, and simple suffix stripping.
3. The keyword-only baseline selects the best source sentence and emits support if coverage ≥ 0.64.
4. The enhanced checker uses the **same** score and threshold. If the highest-scoring sentence has coverage ≥ 0.36 and the claim differs in a literal number (both contain numbers, with comma separators normalized) or explicit negation presence, flag a conflict hint. Otherwise coverage ≥ 0.64 yields a supported *signal*.
5. If the retrieved context is insufficient but a non-conflicting high-overlap match exists outside it, flag a possible retrieval miss. Otherwise flag unverified. These labels do not establish semantic correctness.

No NLI model is used for the current audit. The thresholds were present before the synthetic development set. No threshold selection was made from the external test slice. The guard check on outside-context evidence was tightened separately for diagnosis; the fixed-context benchmark's support rule remained unchanged.

## Evaluation: two different questions

### Synthetic development set (ClaimFault-Synth72 v1)

72 assistant-authored claims, 36 supported and 36 unsupported, in 12 fictional topic groups. The examples were authored with knowledge of the existing lexical/number/negation rules; they are not independent held-out data. Positive means **supported by the supplied source**. Both methods see the same complete context.

| Metric | Keyword overlap | Overlap + guards |
|---|---:|---:|
| Precision | 45.8% | 64.3% |
| Recall | 75.0% | 75.0% |
| F1 | 56.8% | 69.2% |
| TP / FP / TN / FN | 27 / 32 / 4 / 9 | 27 / 15 / 21 / 9 |

### External test: RAGTruth QA slice

Source: [ParticleMedia/RAGTruth](https://github.com/ParticleMedia/RAGTruth), [paper](https://arxiv.org/abs/2401.00396). Repository MIT license notice in `docs/data/RAGTruth-LICENSE.txt`; original source passages originate from existing corpora.

Deterministic slice: response.jsonl lines 15001–15360, source_info.jsonl lines 2501–2560. Retain every good-quality test-split QA response with a matching source. No filtering based on predicted outcomes. Source IDs: 15422, 15438, 15442, 15450, 15453, 15454, 15455, 15466, 15478. File blob SHAs: response f9ae5913fb9976684f3e13be3cd3465062db54cc; source 119277774009f110aa58596b93f9512f62594a89.

50 responses, 9 source groups, 16 annotated spans. Split answers at punctuation/newlines, retaining Unicode code-point offsets. Every span's text was checked against its recorded offsets. 341 segments, of which 23 overlap one or more annotated spans (6.7%). Positive means **segment overlaps an annotated hallucination span**, including implicit-true spans. An unmarked segment is a negative proxy, not independently verified entailment. Neither method gets gold labels as input. Both see the identical retrieved reference context from the dataset (this is **verification**, not a retrieval-recall or end-to-end RAG benchmark).

| Metric | Keyword-only flagger | Overlap + guards flagger |
|---|---:|---:|
| Precision | 9.0% | 9.3% |
| Recall | 78.3% | 82.6% |
| F1 | 16.2% | 16.7% |
| TP / FP / TN / FN | 18 / 181 / 137 / 5 | 19 / 186 / 132 / 4 |

The synthetic result does **not** generalize to this public sample. The guards caught one additional marked segment but produced five additional false alarms. Broadly flagging all low-coverage sentences yields a poor precision operating point. This is evidence to improve the verifier, not to present these heuristics as a reliable detector. No claim of superiority over another tool/model.

The browser computes 95% percentile intervals with 500 deterministic bootstrap replicates, resampling the source groups to reflect correlations within each source. On the public slice, enhanced precision CI ≈ 6.1–13.0%, recall CI ≈ 68.2–95.7%. With only nine source groups and proxy labels, the intervals are exploratory; they do not establish population-wide performance. The threshold sweep is descriptive, not a test-tuned new threshold.

## Failure modes

- Paraphrases and equivalent number words have low token coverage.
- Same literal number, changed units/ranges (e.g. dollars per month vs year).
- Subject/object reversal, before/after and trend-direction changes.
- Implicit or multi-clause negation; numeric guards do not reason about scope.
- Headers and non-claim fragments can be counted as false alarms by the sentence-like segment conversion.
- Multi-hop entailment across sentences and contradictory documents require more capable verification.
- The root-cause hints and mutation probes have unit tests, not a separate labeled causal accuracy benchmark.

## Reproduce

```sh
python3 -m http.server 8000 --directory docs
node tests/engine.test.js
node tests/benchmark.test.js
node tests/ui-contract.test.js
node scripts/report.js
```

The benchmark runs in Node and in the browser from the same code and same bundled datasets. Inspect the raw data in `docs/data`, source-group bootstrap and metric definitions in `docs/benchmark.js`, and the generated evaluation summary in `eval/summary.json`. The UI harness mocks model responses; the published audit does not fake inference.

## Next research step

A small quantized ONNX NLI model (e.g. MobileBERT-MNLI, whose q8 weights are approximately 27 MB) is a candidate for opt-in Deep mode. First verify actual browser download, inference, output label mapping and input-pair truncation. Compare lexical, NLI and combined methods on a new locked test slice that wasn't inspected during model/threshold selection. Do not tune on this public slice, which is now observed. Offline Fast mode remains necessary. Do not claim Deep mode exists until verified.

## GitHub Pages

The public [GitHub Pages deployment](https://eshablink.github.io/claimfault-lab/) serves the contents of `docs/` as static files. No backend, database or inference API key is required. To deploy from a branch, select main /docs in Settings → Pages.
