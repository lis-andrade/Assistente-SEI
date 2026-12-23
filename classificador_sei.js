/**
 * Motor leve de classificação e busca semântica (TF-IDF + Similaridade de Cosseno)
 * Roda 100% no navegador em JavaScript puro.
 */

// 1. Base de modelos do setor (adicione ou edite quantos quiser)
const BASE_MODELOS = [
  {
    id: "notificacao_atraso",
    titulo: "Notificação por Atraso em Manutenção",
    palavrasChave: "atraso manutencao corretiva equipamento raio-x ventilador monitor notificacao prazo contratada unidade hospitalar penalidade",
    template: `1. RELATÓRIO DA OCORRÊNCIA
Trata-se do processo nº {{PROCESSO}}, referente ao Contrato nº {{CONTRATO}}, no qual foi constatado atraso no atendimento de chamado corretivo pela empresa contratada.

1.1. Da Notificação Formal
Diante do exposto, notifica-se a empresa para apresentação de justificativa formal e cronograma de regularização no prazo de 48 (quarenta e oito) horas, sob pena de aplicação das sanções contratuais cabíveis.`
  },
  {
    id: "atesto_fatura",
    titulo: "Atesto / Certificação de Fatura",
    palavrasChave: "atesto certificacao visto fatura nota fiscal pagamento competencia servicos executados relatorio mensal liquidacao",
    template: `1. ANÁLISE DOCUMENTAL E ATESTO
No âmbito do processo nº {{PROCESSO}}, vinculado ao Contrato nº {{CONTRATO}}, foram analisados os relatórios técnicos e a nota fiscal referente ao valor de {{VALOR}}.

1.1. Conclusão
Constatada a regularidade dos serviços prestados no período, encaminham-se os autos para as providências de certificação, atesto e liquidação da despesa.`
  },
  {
    id: "parecer_tecnico",
    titulo: "Parecer Técnico de Equipamento / Contrato",
    palavrasChave: "parecer tecnico avaliacao calibracao seguranca eletrica engenharia clinica especificacao laudo conformidade substituicao peca",
    template: `1. OBJETO DA ANÁLISE
O presente parecer técnico analisa a demanda instruída no processo nº {{PROCESSO}}, referente ao Contrato nº {{CONTRATO}}.

1.1. Avaliação Técnica
Após verificação dos parâmetros técnicos e da documentação apresentada, observa-se a necessidade de atendimento às normas de segurança e desempenho aplicáveis aos equipamentos médico-hospitalares.`
  }
];

// Palavras sem peso semântico (stop words) para melhorar a precisão
const STOP_WORDS = new Set([
  "a", "o", "as", "os", "de", "do", "da", "dos", "das", "em", "no", "na",
  "nos", "nas", "para", "por", "com", "sem", "que", "se", "ao", "aos", "e",
  "ou", "um", "uma", "uns", "umas", "foi", "sao", "ser", "esta", "este"
]);

// 2. Normaliza e transforma texto em lista de tokens limpos (sem acentos e pontuação)
function tokenizar(texto) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((p) => p.length > 1 && !STOP_WORDS.has(p));
}

// 3. Calcula TF-IDF e Similaridade de Cosseno
function sugerirModelos(textoNovo, topK = 3) {
  const docsTokens = BASE_MODELOS.map((m) => tokenizar(m.titulo + " " + m.palavrasChave + " " + m.template));
  const queryTokens = tokenizar(textoNovo);
  const todosDocs = [...docsTokens, queryTokens];

  // Vocabulário único
  const vocab = Array.from(new Set(todosDocs.flat()));
  const N = todosDocs.length;

  // IDF (Inverse Document Frequency)
  const idf = {};
  vocab.forEach((termo) => {
    const df = todosDocs.filter((doc) => doc.includes(termo)).length;
    idf[termo] = Math.log((N + 1) / (df + 1)) + 1;
  });

  // Vetor TF-IDF de um documento
  function vetorTFIDF(tokens) {
    const freq = {};
    tokens.forEach((t) => (freq[t] = (freq[t] || 0) + 1));
    return vocab.map((termo) => ((freq[termo] || 0) / (tokens.length || 1)) * idf[termo]);
  }

  // Similaridade de Cosseno entre dois vetores
  function cosseno(vA, vB) {
    let dot = 0, normA = 0, normB = 0;
    for (let i = 0; i < vA.length; i++) {
      dot += vA[i] * vB[i];
      normA += vA[i] * vA[i];
      normB += vB[i] * vB[i];
    }
    return normA && normB ? dot / (Math.sqrt(normA) * Math.sqrt(normB)) : 0;
  }

  const vetorQuery = vetorTFIDF(queryTokens);

  return BASE_MODELOS
    .map((modelo, idx) => ({
      ...modelo,
      score: Math.round(cosseno(vetorQuery, vetorTFIDF(docsTokens[idx])) * 1000) / 10
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

// 4. Extrator automático de dados do SEI com Regex
function extrairDadosSEI(texto) {
  const processo = (texto.match(/\b\d{8}\.\d{6}\/\d{4}-\d{2}\b/) || [])[0] || "NÃO IDENTIFICADO";
  const contrato = (texto.match(/(?:contrato|n[º°])\s*(\d{1,4}\/\d{4})/i) || [])[1] || "NÃO IDENTIFICADO";
  const valor = (texto.match(/R\$\s*[\d\.]+,\d{2}/i) || [])[0] || "R$ 0,00";

  return { processo, contrato, valor };
}

// 5. Preenche o template escolhido com os dados extraídos
function preencherTemplate(template, dados) {
  return template
    .replaceAll("{{PROCESSO}}", dados.processo)
    .replaceAll("{{CONTRATO}}", dados.contrato)
    .replaceAll("{{VALOR}}", dados.valor);
}
