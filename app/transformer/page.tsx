import type { Metadata } from "next";
import { SubNav } from "../scaling-lab/SubNav";
import { Architecture } from "./Architecture";
import { AttentionLab, MaskDiagram, MultiHead } from "./Attention";
import { PositionalEncodingLab, TokenEmbed } from "./Embeddings";
import { NextWord } from "./NextWord";
import { FamiliesLab, LeakDemo } from "./Families";
import { HeroViz } from "./HeroViz";
import { Identities, ScaleDemo, SimilarityLab, SimilarityTable } from "./Similarity";

export const metadata: Metadata = {
  title: "Attention Is All You Need, explained with animations — Transformer Lab",
  description:
    "Understand the Transformer step by step: tokens, embeddings, positional encoding, dot product vs cosine vs Euclidean similarity, self-attention, multi-head attention, the full architecture, and how one next word is predicted.",
};

const sections = [
  ["big", "Big picture"],
  ["embed", "Tokens & embeddings"],
  ["position", "Positional encoding"],
  ["similarity", "Similarity"],
  ["attention", "Self-attention"],
  ["heads", "Heads & masks"],
  ["arch", "Architecture"],
  ["families", "Encoder vs decoder"],
  ["predict", "Predict a word"],
  ["compare", "Compare"],
] as const;

export default function TransformerPage() {
  return (
    <>
      <header className="sl-hero shell">
        <div className="tf-hero">
          <div>
            <span className="sl-kicker">
              Transformer Lab · “Attention Is All You Need” (Vaswani et al., 2017)
            </span>
            <h1>
              How a transformer <em>reads and predicts</em> the next word
            </h1>
            <p>
              From raw text to one predicted word, with every step animated: embeddings, positional
              encoding, three ways to measure similarity, self-attention, multi-head attention, the
              full architecture, encoder-only vs decoder-only models, and sampling. Numbers on
              screen come from real code running a tiny hand-weighted model you can inspect.
            </p>
          </div>
          <HeroViz />
        </div>
        <div className="tf-tldr">
          <div>
            <b>Parallel</b>
            <span>Every word looks at every other word at once, not one after another.</span>
          </div>
          <div>
            <b>Similarity</b>
            <span>Relevance is a scaled dot product of a query with each key.</span>
          </div>
          <div>
            <b>Three families</b>
            <span>
              Encoder-only, decoder-only and encoder–decoder differ mainly by the attention mask.
            </span>
          </div>
          <div>
            <b>One word at a time</b>
            <span>The model predicts a single next token, appends it and repeats.</span>
          </div>
        </div>
      </header>
      <SubNav sections={sections} ariaLabel="Sections on this page" />
      <div className="shell">
        <section id="big" className="sl-sec">
          <span className="sl-kicker">1 · Big picture</span>
          <h2>One idea: let every word look at every other word</h2>
          <p className="sl-sub">
            Before transformers, models such as RNNs read a sentence one word at a time and squeezed
            the past into one fixed-size memory. The 2017 paper replaced that loop with attention:
            every word directly asks every other word what is relevant, all at once, in parallel on
            a GPU.
          </p>
          <div className="sl-grid sl-g2 sl-mt">
            <div className="sl-card">
              <h3>The whole job in 8 steps</h3>
              <ol className="tf-steps-list">
                <li>
                  <b>Tokenise</b> the text into pieces and look up their ids.
                </li>
                <li>
                  <b>Embed</b> each id as a vector of numbers (meaning).
                </li>
                <li>
                  <b>Add position</b> so the model knows word order.
                </li>
                <li>
                  <b>Self-attention</b>: each token gathers information from the others using query,
                  key and value vectors.
                </li>
                <li>
                  <b>Feed-forward + residual + normalise</b> to transform what was gathered. Repeat
                  steps 4 and 5 for N layers.
                </li>
                <li>
                  <b>Take the last token&apos;s vector</b>, the summary of the whole context.
                </li>
                <li>
                  <b>Score every vocabulary word</b> with a dot product (logits).
                </li>
                <li>
                  <b>Softmax and pick</b> the next word, append it, and repeat.
                </li>
              </ol>
            </div>
            <div className="sl-card">
              <h3>Why it won</h3>
              <table className="tf-table-tight">
                <thead>
                  <tr>
                    <th></th>
                    <th>RNN / LSTM</th>
                    <th>Transformer</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="k">Reads</td>
                    <td>word by word, in order</td>
                    <td>all words at once</td>
                  </tr>
                  <tr>
                    <td className="k">Training speed</td>
                    <td>slow, cannot parallelise over time</td>
                    <td>fast, parallel on GPUs</td>
                  </tr>
                  <tr>
                    <td className="k">Long-range links</td>
                    <td>signal fades over many steps</td>
                    <td>any two words are one step apart</td>
                  </tr>
                  <tr>
                    <td className="k">Cost with length n</td>
                    <td>O(n) steps, but sequential</td>
                    <td>O(n²) attention scores</td>
                  </tr>
                  <tr>
                    <td className="k">Memory</td>
                    <td>one fixed state</td>
                    <td>all past tokens (KV cache)</td>
                  </tr>
                </tbody>
              </table>
              <p style={{ marginBottom: 0 }}>
                The price is the n² attention matrix, which is why very long contexts need special
                tricks (flash attention, sparse or sliding windows).
              </p>
            </div>
          </div>
          <div className="sl-callout">
            <p>
              <b>About the numbers.</b> A real model has billions of learned weights. To let you see
              every number, this page uses a toy transformer with 4 dimensions and weights set by
              hand. The operations (embedding, sinusoidal position, scaled dot-product attention,
              softmax, residual, LayerNorm, feed-forward, unembedding, sampling) are exactly the
              real ones. Only the weights are chosen instead of learned, so treat the specific
              probabilities as illustrations.
            </p>
          </div>
        </section>

        <section id="embed" className="sl-sec">
          <span className="sl-kicker">2 · Tokens and embeddings</span>
          <h2>Turning words into vectors</h2>
          <p className="sl-sub">
            Computers need numbers. First text becomes integer ids, then each id selects a learned
            vector, an embedding. Click a token to inspect its vector and what position adds to it.
          </p>
          <div className="sl-mt">
            <TokenEmbed />
          </div>
          <div className="sl-card sl-scroll sl-mt">
            <table className="tf-table-tight">
              <thead>
                <tr>
                  <th>Idea</th>
                  <th>What it is</th>
                  <th>Learned?</th>
                  <th>Size</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="k">Tokenisation</td>
                  <td>
                    Split text into sub-word pieces (BPE, SentencePiece) and map each to an integer
                    id.
                  </td>
                  <td>Built once from data, then fixed</td>
                  <td>1 integer per token</td>
                </tr>
                <tr>
                  <td className="k">One-hot encoding</td>
                  <td>
                    A vector as long as the vocabulary with a single 1. Same as an id, but huge and
                    sparse.
                  </td>
                  <td>No</td>
                  <td>vocab size (50k+)</td>
                </tr>
                <tr>
                  <td className="k">Embedding</td>
                  <td>
                    A dense vector looked up by id. Meaning lives in its direction. It is a one-hot
                    vector times a learned matrix.
                  </td>
                  <td>Yes</td>
                  <td>d_model (512 to 12,288)</td>
                </tr>
                <tr>
                  <td className="k">Positional encoding</td>
                  <td>
                    A vector that says where in the sequence the token sits. Added to the embedding.
                  </td>
                  <td>Fixed (sinusoidal) or learned</td>
                  <td>d_model</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="tf-key">
            <b>Key idea</b>
            <p>
              Meaning lives in the embedding vector. Words are never stored as letters, only as
              learned numbers.
            </p>
          </div>
        </section>

        <section id="position" className="sl-sec">
          <span className="sl-kicker">3 · Positional encoding</span>
          <h2>Attention has no sense of order, so we add one</h2>
          <p className="sl-sub">
            Attention treats the input as a set: shuffle the words and the scores are the same. The
            paper adds a fixed code to each slot, built from sines and cosines of different
            frequencies: <span className="tf-formula">PE(pos, 2i) = sin(pos / 10000^(2i/d))</span>{" "}
            and <span className="tf-formula">PE(pos, 2i+1) = cos(pos / 10000^(2i/d))</span>.
          </p>
          <div className="sl-mt">
            <PositionalEncodingLab />
          </div>
          <div className="sl-card sl-scroll sl-mt">
            <table className="tf-table-tight">
              <thead>
                <tr>
                  <th>Method</th>
                  <th>How</th>
                  <th>Strength</th>
                  <th>Weakness</th>
                  <th>Used by</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="k">Sinusoidal (fixed)</td>
                  <td>Add sin/cos codes</td>
                  <td>No parameters, any length in theory</td>
                  <td>Generalises to long inputs only moderately</td>
                  <td>Original Transformer</td>
                </tr>
                <tr>
                  <td className="k">Learned absolute</td>
                  <td>A trainable vector per position</td>
                  <td>Simple, flexible</td>
                  <td>Hard limit at the trained length</td>
                  <td>GPT-2, BERT</td>
                </tr>
                <tr>
                  <td className="k">Rotary (RoPE)</td>
                  <td>Rotate queries and keys by an angle per position</td>
                  <td>Encodes relative distance inside q·k</td>
                  <td>Needs scaling tricks for very long context</td>
                  <td>Llama, Mistral, Qwen</td>
                </tr>
                <tr>
                  <td className="k">ALiBi</td>
                  <td>Subtract a distance penalty from scores</td>
                  <td>Extrapolates to longer text</td>
                  <td>Fixed bias shape</td>
                  <td>BLOOM, MPT</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="tf-key">
            <b>Key idea</b>
            <p>
              Order comes from adding a position code to each embedding. Meaning and position travel
              together in one vector.
            </p>
          </div>
        </section>

        <section id="similarity" className="sl-sec">
          <span className="sl-kicker">4 · Similarity</span>
          <h2>Dot product, cosine similarity and Euclidean distance</h2>
          <p className="sl-sub">
            Attention is a similarity search: how well does this query match each key? There are
            three standard ways to measure it. Drag the arrows and see which measure reacts to
            direction, which to length, and which to both.
          </p>
          <div className="sl-mt">
            <SimilarityLab />
          </div>
          <SimilarityTable />
          <h3 className="tf-h3">How the three are connected</h3>
          <Identities />
          <h3 className="tf-h3">Why attention divides by √d_k</h3>
          <p className="sl-sub" style={{ marginTop: 6 }}>
            Transformers use the plain dot product for speed, but the dot product grows with the
            vector size. Scaling by √d_k keeps scores in a range where softmax can still mix several
            words.
          </p>
          <ScaleDemo />
          <div className="sl-callout">
            <p>
              <b>Which one should I use?</b> Inside a transformer&apos;s attention the dot product
              is used (scaled). For searching embeddings (RAG, semantic search) cosine similarity is
              the default because it ignores length. For clustering and nearest-neighbour on
              features that have meaningful scale, use Euclidean distance. If your vectors are
              normalised the three give the same ranking.
            </p>
          </div>
          <div className="tf-key">
            <b>Key idea</b>
            <p>
              Attention scores are dot products. Cosine ignores length, distance cares about it, and
              on normalised vectors all three rank the same way.
            </p>
          </div>
        </section>

        <section id="attention" className="sl-sec">
          <span className="sl-kicker">5 · Self-attention</span>
          <h2>Query, key, value: a soft lookup table</h2>
          <p className="sl-sub">
            Think of a library. A <b>query</b> is your question. Every book has a <b>key</b> (its
            label) and a <b>value</b> (its content). You compare your question with all labels, then
            read a blend of the contents, weighted by how well each label matched. Step through it
            below for any token.
          </p>
          <div className="sl-mt">
            <AttentionLab />
          </div>
          <div className="sl-card sl-mt">
            <p style={{ margin: 0 }}>
              <span className="tf-formula">Attention(Q, K, V) = softmax( Q Kᵀ / √d_k ) V</span> This
              single line is the whole mechanism. Q, K and V are the token vectors multiplied by
              three learned matrices W_Q, W_K, W_V.
            </p>
          </div>
          <div className="tf-key">
            <b>Key idea</b>
            <p>
              Attention is a soft lookup: compare the query with every key, turn the scores into
              weights, and blend the values.
            </p>
          </div>
        </section>

        <section id="heads" className="sl-sec">
          <span className="sl-kicker">6 · Multi-head attention and masks</span>
          <h2>Several ways of looking at once</h2>
          <p className="sl-sub">
            One attention pattern cannot capture everything a word needs (its subject, the previous
            word, a distant reference). Multi-head attention runs h smaller attentions in parallel
            on slices of the vector, then joins the results. Here are two heads looking at the same
            last word with different dimensions.
          </p>
          <MultiHead />
          <p className="sl-sub sl-mt" style={{ marginTop: 14 }}>
            Real models learn what each head specialises in: syntax, coreference, copying earlier
            text. The paper used h = 8 heads of d_k = 64 inside d_model = 512.
          </p>
          <h3 className="tf-h3">Who may look at whom: masking</h3>
          <div className="sl-mt">
            <MaskDiagram />
          </div>
          <div className="tf-key">
            <b>Key idea</b>
            <p>
              Heads give the model several views at once. The mask decides who is allowed to look at
              whom, and that one choice is what separates encoder models from decoder models.
            </p>
          </div>
        </section>

        <section id="arch" className="sl-sec">
          <span className="sl-kicker">7 · The full architecture</span>
          <h2>Stack the blocks N times</h2>
          <p className="sl-sub">
            Click any block to read what it does, or let the data flow animate through the model in
            order. Switch to the GPT style to see the version used by modern chat models, which
            keeps only the decoder.
          </p>
          <div className="sl-mt">
            <Architecture />
          </div>
          <div className="sl-card sl-scroll sl-mt">
            <table className="tf-table-tight">
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Layers</th>
                  <th>d_model</th>
                  <th>Heads</th>
                  <th>Parameters</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="k">Toy model on this page</td>
                  <td>1</td>
                  <td>4</td>
                  <td>1 to 2</td>
                  <td>about 100</td>
                </tr>
                <tr>
                  <td className="k">Original Transformer (base)</td>
                  <td>6 + 6</td>
                  <td>512</td>
                  <td>8</td>
                  <td>about 65 million</td>
                </tr>
                <tr>
                  <td className="k">Original Transformer (big)</td>
                  <td>6 + 6</td>
                  <td>1024</td>
                  <td>16</td>
                  <td>about 213 million</td>
                </tr>
                <tr>
                  <td className="k">GPT-2 small</td>
                  <td>12</td>
                  <td>768</td>
                  <td>12</td>
                  <td>about 124 million</td>
                </tr>
                <tr>
                  <td className="k">GPT-3</td>
                  <td>96</td>
                  <td>12,288</td>
                  <td>96</td>
                  <td>175 billion</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="tf-key">
            <b>Key idea</b>
            <p>
              The block is always the same: attention, then a feed-forward network, each wrapped in
              a residual connection and normalisation. Stack it N times.
            </p>
          </div>
        </section>

        <section id="families" className="sl-sec">
          <span className="sl-kicker">8 · Encoder-only vs decoder-only vs encoder–decoder</span>
          <h2>Same blocks, different mask, different job</h2>
          <p className="sl-sub">
            All three families are built from the same attention blocks. They differ in{" "}
            <b>which tokens may look at which</b>, in <b>how they are trained</b>, and so in{" "}
            <b>what they are good at</b>. Switch between them to see who attends to whom.
          </p>
          <div className="sl-mt">
            <FamiliesLab />
          </div>
          <h3 className="tf-h3">The same sentence under two attention rules</h3>
          <LeakDemo />
          <h3 className="tf-h3">Side-by-side differences</h3>
          <div className="sl-card sl-scroll sl-mt">
            <table className="tf-table-tight">
              <thead>
                <tr>
                  <th></th>
                  <th>Encoder-only</th>
                  <th>Decoder-only</th>
                  <th>Encoder–decoder</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="k">Also called</td>
                  <td>Bidirectional, auto-encoding</td>
                  <td>Autoregressive, causal language model</td>
                  <td>Sequence-to-sequence (seq2seq)</td>
                </tr>
                <tr>
                  <td className="k">Blocks used</td>
                  <td>Encoder stack</td>
                  <td>Decoder stack, no cross-attention</td>
                  <td>Both stacks joined by cross-attention</td>
                </tr>
                <tr>
                  <td className="k">Who sees whom</td>
                  <td>Every token sees every token, left and right</td>
                  <td>Each token sees only itself and earlier tokens</td>
                  <td>Encoder: full. Decoder: causal plus full view of the source</td>
                </tr>
                <tr>
                  <td className="k">Training objective</td>
                  <td>Masked-token prediction: hide about 15% of the tokens and recover them</td>
                  <td>Next-token prediction at every position</td>
                  <td>
                    Denoising or text-to-text: rebuild corrupted spans (T5), rewrite or translate
                    (BART, MT)
                  </td>
                </tr>
                <tr>
                  <td className="k">What it outputs</td>
                  <td>
                    A contextual vector for every token (plus a pooled vector for the whole text)
                  </td>
                  <td>A probability distribution over the next token</td>
                  <td>A generated output sequence</td>
                </tr>
                <tr>
                  <td className="k">Generates text?</td>
                  <td>Not natively</td>
                  <td>Yes, one token at a time</td>
                  <td>Yes, one token at a time</td>
                </tr>
                <tr>
                  <td className="k">Cost at inference</td>
                  <td>One parallel pass over the input</td>
                  <td>One pass per new token, sped up by the KV cache</td>
                  <td>One encoder pass, then one decoder pass per new token</td>
                </tr>
                <tr>
                  <td className="k">Typical tasks</td>
                  <td>
                    Classification, named entities, semantic search embeddings, reranking,
                    extractive QA
                  </td>
                  <td>Chat, writing, code, reasoning, few-shot prompting</td>
                  <td>Translation, summarisation, rewriting, speech to text</td>
                </tr>
                <tr>
                  <td className="k">Example models</td>
                  <td>BERT, RoBERTa, DeBERTa, sentence-embedding models</td>
                  <td>GPT family, Llama, Mistral, Qwen</td>
                  <td>T5, BART, Whisper, the original Transformer</td>
                </tr>
                <tr>
                  <td className="k">Typical size</td>
                  <td>BERT-base 110M, BERT-large 340M parameters</td>
                  <td>GPT-2 small 124M up to hundreds of billions</td>
                  <td>T5-base about 220M up to 11B</td>
                </tr>
                <tr>
                  <td className="k">Main weakness</td>
                  <td>Cannot write long text. BERT reads at most 512 tokens</td>
                  <td>Cannot use words to the right when understanding a fixed text</td>
                  <td>Two stacks to train and serve, more complex</td>
                </tr>
                <tr>
                  <td className="k">Why people pick it</td>
                  <td>Cheap, accurate vectors for understanding and search</td>
                  <td>One simple objective that scales and handles many tasks by prompting</td>
                  <td>Strong when input and output are clearly different texts</td>
                </tr>
              </tbody>
            </table>
          </div>
          <h3 className="tf-h3">Which one should you use?</h3>
          <div className="sl-card sl-scroll sl-mt">
            <table className="tf-table-tight">
              <thead>
                <tr>
                  <th>Your task</th>
                  <th>Best fit</th>
                  <th>Why</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="k">Chat assistant, code generation, writing</td>
                  <td>Decoder-only</td>
                  <td>Generates fluently and follows instructions in the prompt.</td>
                </tr>
                <tr>
                  <td className="k">Semantic search or RAG retrieval</td>
                  <td>Encoder-only (embedding model)</td>
                  <td>One cheap vector per document or query, compared with cosine similarity.</td>
                </tr>
                <tr>
                  <td className="k">Reranking search results</td>
                  <td>Encoder-only (cross-encoder)</td>
                  <td>Reads query and document together with full attention.</td>
                </tr>
                <tr>
                  <td className="k">Tagging, sentiment, entity extraction</td>
                  <td>Encoder-only, or a small decoder with a prompt</td>
                  <td>Needs a label per text or token, no generation.</td>
                </tr>
                <tr>
                  <td className="k">Translation, summarisation</td>
                  <td>Encoder–decoder, or a decoder-only LLM</td>
                  <td>
                    Input and output are different texts. LLMs now match or beat dedicated models at
                    scale.
                  </td>
                </tr>
                <tr>
                  <td className="k">Speech to text</td>
                  <td>Encoder–decoder (Whisper)</td>
                  <td>The encoder reads audio, the decoder writes the transcript.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="tf-key">
            <b>Key idea</b>
            <p>
              Encoders understand, decoders generate. An encoder sees the whole text in both
              directions and produces rich vectors. A decoder is not allowed to peek right, which is
              exactly what lets it write one word at a time. Today most large language models are
              decoder-only because one next-word objective scales simply and covers many tasks.
            </p>
          </div>
        </section>

        <section id="predict" className="sl-sec">
          <span className="sl-kicker">9 · Predicting the next word</span>
          <h2>One forward pass, end to end</h2>
          <p className="sl-sub">
            Follow “the cat sat on the …” through every stage of the toy model. Use the stage
            buttons or auto-play, and on the last stage change temperature, top-k and top-p, then
            draw a word.
          </p>
          <div className="sl-mt">
            <NextWord />
          </div>
          <div className="sl-grid sl-g2 sl-mt">
            <div className="sl-card">
              <h3>Generating a sentence is a loop</h3>
              <p>
                The model only ever predicts <b>one</b> next token. To write a paragraph it appends
                the chosen word to the input and runs the whole pass again, until it emits an end
                token or hits a length limit. This is called autoregressive generation.
              </p>
              <p style={{ marginBottom: 0 }}>
                To avoid recomputing old tokens each time, inference caches every layer&apos;s keys
                and values (the <b>KV cache</b>). Each new step only computes the query, key and
                value for the one new token.
              </p>
            </div>
            <div className="sl-card">
              <h3>Training vs inference</h3>
              <p>
                <b>Training:</b> the whole text is fed in at once with the causal mask. Every
                position predicts its own next word and a loss (cross-entropy between the predicted
                distribution and the real next word) is averaged. Gradients update all weights. This
                is called teacher forcing.
              </p>
              <p style={{ marginBottom: 0 }}>
                <b>Inference:</b> no gradients, one token at a time, and the sampling rule (greedy,
                temperature, top-k, top-p) decides which word is used.
              </p>
            </div>
          </div>
        </section>

        <section id="compare" className="sl-sec">
          <span className="sl-kicker">10 · Cheat sheet</span>
          <h2>Everything on one screen</h2>
          <div className="sl-card sl-scroll sl-mt">
            <table className="tf-table-tight">
              <thead>
                <tr>
                  <th>Piece</th>
                  <th>Question it answers</th>
                  <th>Core formula</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="k">Embedding</td>
                  <td>What does this token mean?</td>
                  <td className="mono">e = E[id]</td>
                </tr>
                <tr>
                  <td className="k">Positional encoding</td>
                  <td>Where is it in the sentence?</td>
                  <td className="mono">x = e + PE(pos)</td>
                </tr>
                <tr>
                  <td className="k">Similarity (dot product)</td>
                  <td>How well does this query match that key?</td>
                  <td className="mono">score = q · k</td>
                </tr>
                <tr>
                  <td className="k">Scaling</td>
                  <td>How do I keep scores in a safe range?</td>
                  <td className="mono">score / √d_k</td>
                </tr>
                <tr>
                  <td className="k">Softmax</td>
                  <td>How much attention does each token get?</td>
                  <td className="mono">wᵢ = exp(sᵢ) / Σ exp(sⱼ)</td>
                </tr>
                <tr>
                  <td className="k">Attention</td>
                  <td>What information should flow into this token?</td>
                  <td className="mono">Σ wᵢ vᵢ</td>
                </tr>
                <tr>
                  <td className="k">Multi-head</td>
                  <td>Can I look at several relationships at once?</td>
                  <td className="mono">concat(head₁…head_h) W_O</td>
                </tr>
                <tr>
                  <td className="k">Residual + LayerNorm</td>
                  <td>How do I keep deep stacks trainable?</td>
                  <td className="mono">LN(x + sublayer(x))</td>
                </tr>
                <tr>
                  <td className="k">Feed-forward</td>
                  <td>How do I process each token&apos;s gathered info?</td>
                  <td className="mono">W₂ · act(W₁ x)</td>
                </tr>
                <tr>
                  <td className="k">Unembedding + softmax</td>
                  <td>Which word comes next?</td>
                  <td className="mono">softmax(h · Eᵀ / T)</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="sl-foot">
            Source: Vaswani et al., “Attention Is All You Need”, NeurIPS 2017. Parameter counts are
            the commonly cited figures. The toy model is for teaching: a hand-weighted 4-dimensional
            network whose operations match the paper but whose weights are not learned.
          </p>
        </section>
      </div>
    </>
  );
}
