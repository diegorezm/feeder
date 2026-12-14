// Placeholder data until the Go feed service is wired up.
import type { Article, Category, Feed } from "@/lib/types";

export const categories: Category[] = [
  { id: "brasil", title: "Brasil & Estado" },
  { id: "mundo", title: "Mundo & Geopolítica" },
  { id: "ciencia", title: "Ciência & Dados" },
];

export const feeds: Feed[] = [
  { id: "senado", title: "Agência Senado", categoryId: "brasil", siteUrl: "https://www12.senado.leg.br/noticias" },
  { id: "abr", title: "Agência Brasil", categoryId: "brasil", siteUrl: "https://agenciabrasil.ebc.com.br" },
  { id: "nexo", title: "Nexo Jornal", categoryId: "brasil", siteUrl: "https://www.nexojornal.com.br" },
  { id: "bbc", title: "BBC News Brasil", categoryId: "mundo", siteUrl: "https://www.bbc.com/portuguese" },
  { id: "dw", title: "DW Brasil", categoryId: "mundo", siteUrl: "https://www.dw.com/pt-br" },
  { id: "fapesp", title: "Pesquisa FAPESP", categoryId: "ciencia", siteUrl: "https://revistapesquisa.fapesp.br" },
  { id: "owid", title: "Our World in Data", categoryId: "ciencia", siteUrl: "https://ourworldindata.org" },
];

const today = new Date();
const at = (daysAgo: number, h: number, m: number) => {
  const d = new Date(today);
  d.setDate(d.getDate() - daysAgo);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};

const p = (...paragraphs: string[]) => paragraphs.map((t) => `<p>${t}</p>`).join("");

export const articles: Article[] = [
  {
    id: "a1",
    feedId: "senado",
    title: "Vai à CCJ projeto que restringe benefícios penais para criminosos profissionais",
    url: "https://www12.senado.leg.br/noticias",
    summary:
      "A Comissão de Segurança Pública aprovou na quarta-feira um projeto de lei que restringe a concessão de benefícios penais para quem pratica crimes de forma habitual.",
    content: p(
      "A Comissão de Segurança Pública (CSP) aprovou na quarta-feira um projeto de lei que restringe a concessão de benefícios penais para quem pratica crimes de forma habitual ou profissional.",
      "O texto segue agora para a Comissão de Constituição e Justiça (CCJ), onde será analisado em caráter terminativo.",
      "Segundo o relator, a proposta busca diferenciar o infrator eventual daquele que faz do crime o seu meio de vida.",
    ),
    publishedAt: at(0, 14, 6),
    read: false,
    starred: false,
  },
  {
    id: "a2",
    feedId: "senado",
    title: "Girão pede fiscalização dos gastos com reforma do Castelão",
    url: "https://www12.senado.leg.br/noticias",
    summary:
      "Em pronunciamento no Plenário, o senador criticou o valor previsto para a reforma da Arena Castelão, em Fortaleza.",
    content: p(
      "Em pronunciamento no Plenário nesta quinta-feira, o senador criticou o valor previsto para a reforma da Arena Castelão, em Fortaleza.",
      "Ele pediu que os órgãos de controle acompanhem a execução do contrato desde a fase de licitação.",
    ),
    publishedAt: at(0, 13, 56),
    read: false,
    starred: false,
  },
  {
    id: "a3",
    feedId: "nexo",
    title: "Precisamos de um Ministério do Idoso? O que diz esta socióloga",
    url: "https://www.nexojornal.com.br",
    author: "Redação Nexo",
    summary:
      "Criação da pasta foi anunciada após a eleição de 2026. Pesquisadora argumenta que política de cuidados é transversal.",
    content:
      p(
        "A criação de uma pasta dedicada à população idosa foi anunciada após a eleição de 2026. Para a pesquisadora ouvida pelo <em>Nexo</em>, a política de cuidados é transversal e depende de coordenação entre saúde, assistência e previdência.",
      ) +
      "<blockquote>“Envelhecer bem não é uma questão de um ministério só, mas de como o Estado inteiro se organiza.”</blockquote>" +
      "<h2>O que está em jogo</h2>" +
      "<ul><li>Coordenação entre ministérios</li><li>Financiamento de cuidadores</li><li>Dados sobre envelhecimento regional</li></ul>" +
      p("O debate deve ganhar força no Congresso durante a votação do orçamento do próximo ano."),
    publishedAt: at(0, 13, 49),
    read: false,
    starred: true,
  },
  {
    id: "a4",
    feedId: "senado",
    title: "CSP analisa projeto sobre abate de drones por forças de segurança",
    url: "https://www12.senado.leg.br/noticias",
    summary:
      "Está em análise na Comissão de Segurança Pública um projeto que autoriza as Forças Armadas e os órgãos de segurança a neutralizar drones.",
    content: p(
      "Está em análise na Comissão de Segurança Pública (CSP) um projeto de lei que autoriza as Forças Armadas e os órgãos de segurança pública federais a neutralizar drones que ameacem pessoas ou instalações sensíveis.",
      "O texto define critérios para o uso de bloqueadores de sinal e para o abate físico dos equipamentos.",
    ),
    publishedAt: at(0, 13, 47),
    read: true,
    starred: false,
  },
  {
    id: "a5",
    feedId: "bbc",
    title: "Como o aumento do nível do mar está mudando cidades costeiras",
    url: "https://www.bbc.com/portuguese",
    summary: "De Jacarta a Veneza, governos testam barreiras, aterros e até a mudança de capitais inteiras.",
    content:
      p(
        "De Jacarta a Veneza, governos testam barreiras, aterros e até a mudança de capitais inteiras para lidar com a subida do nível do mar.",
        "Especialistas alertam que as soluções de engenharia compram tempo, mas não resolvem a causa do problema.",
      ) +
      "<h2>Os números</h2>" +
      "<table><thead><tr><th>Cidade</th><th>Afundamento anual</th></tr></thead><tbody><tr><td>Jacarta</td><td>até 25 cm</td></tr><tr><td>Bangkok</td><td>até 3 cm</td></tr><tr><td>Veneza</td><td>até 0,2 cm</td></tr></tbody></table>",
    publishedAt: at(0, 11, 20),
    read: false,
    starred: false,
  },
  {
    id: "a6",
    feedId: "dw",
    title: "Alemanha aprova nova lei de imigração qualificada",
    url: "https://www.dw.com/pt-br",
    summary: "Mudanças facilitam reconhecimento de diplomas e criam sistema de pontos para trabalhadores estrangeiros.",
    content: p(
      "As mudanças facilitam o reconhecimento de diplomas estrangeiros e criam um sistema de pontos para trabalhadores qualificados.",
      "O governo estima que a economia alemã precise de cerca de 400 mil profissionais estrangeiros por ano.",
    ),
    publishedAt: at(1, 18, 5),
    read: false,
    starred: false,
  },
  {
    id: "a7",
    feedId: "fapesp",
    title: "Sensores de baixo custo mapeiam poluição do ar em São Paulo",
    url: "https://revistapesquisa.fapesp.br",
    summary: "Rede com centenas de estações complementa as medições oficiais e revela diferenças entre bairros.",
    content:
      p(
        "Uma rede com centenas de estações de baixo custo complementa as medições oficiais e revela diferenças marcantes de qualidade do ar entre bairros vizinhos.",
      ) +
      "<pre><code>pm25_media = sum(leituras) / len(leituras)\nalerta = pm25_media &gt; 15  # µg/m³ (OMS)</code></pre>" +
      p("Os dados ficam disponíveis publicamente e são atualizados a cada cinco minutos."),
    publishedAt: at(1, 9, 30),
    read: true,
    starred: true,
  },
  {
    id: "a8",
    feedId: "owid",
    title: "A expectativa de vida dobrou nos últimos dois séculos",
    url: "https://ourworldindata.org",
    summary: "Em 1800, nenhum país tinha expectativa de vida acima de 40 anos. Hoje, a média global passa de 70.",
    content: p(
      "Em 1800, nenhum país do mundo tinha expectativa de vida acima de 40 anos. Hoje, a média global passa de 70 anos.",
      "A maior parte do ganho veio da queda da mortalidade infantil, impulsionada por saneamento, vacinas e nutrição.",
    ),
    publishedAt: at(2, 16, 0),
    read: false,
    starred: false,
  },
  {
    id: "a9",
    feedId: "abr",
    title: "Inflação desacelera e fica dentro da meta pelo terceiro mês",
    url: "https://agenciabrasil.ebc.com.br",
    summary: "Queda nos preços de alimentos e energia puxou o índice para baixo, segundo o IBGE.",
    content: p(
      "A queda nos preços de alimentos e energia elétrica puxou o índice para baixo, segundo dados divulgados pelo IBGE.",
      "No acumulado de 12 meses, a inflação está abaixo do teto da meta pelo terceiro mês consecutivo.",
    ),
    publishedAt: at(3, 10, 15),
    read: false,
    starred: false,
  },
];
