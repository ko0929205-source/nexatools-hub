import type { ReactNode } from 'react'

type Block = string | string[] | { h: string } | { contact: true }
interface Section { title: string; blocks: Block[] }

const SECTIONS: Section[] = [
  {
    title: '1. Sobre esta Política',
    blocks: [
      'A Nexa Digital valoriza a privacidade e a proteção dos dados pessoais dos visitantes do NexaTools Hub.',
      'Esta Política de Privacidade explica quais informações podem ser processadas durante a utilização do site, como elas são utilizadas, onde são armazenadas e quais são os direitos dos usuários, conforme a Lei Geral de Proteção de Dados Pessoais (LGPD — Lei nº 13.709/2018).',
      'Ao utilizar o NexaTools Hub, você poderá consultar as informações descritas nesta política.',
    ],
  },
  {
    title: '2. Dados que processamos',
    blocks: [
      'O NexaTools Hub foi desenvolvido para permitir que diversas ferramentas funcionem diretamente no navegador do usuário.',
      'Atualmente:',
      [
        'Não exigimos cadastro ou criação de conta.',
        'Não solicitamos login ou senha de acesso ao site.',
        'Não coletamos automaticamente os textos e valores digitados nas ferramentas.',
        'Não possuímos sistema próprio de pagamentos ou assinaturas ativo.',
      ],
      'Os dados inseridos nas ferramentas são processados localmente no navegador, sem serem enviados aos servidores da Nexa Digital.',
    ],
  },
  {
    title: '3. Armazenamento local',
    blocks: [
      'A ferramenta Lista de Tarefas utiliza o armazenamento local do navegador (localStorage) para salvar as tarefas adicionadas pelo usuário.',
      'Essas informações:',
      [
        'Permanecem armazenadas no próprio dispositivo.',
        'Não são enviadas aos servidores da Nexa Digital pelo funcionamento atual da ferramenta.',
        'Podem ser removidas pelo usuário ao limpar os dados do navegador.',
      ],
      'Atualmente, as demais ferramentas não armazenam permanentemente os conteúdos digitados.',
    ],
  },
  {
    title: '4. Serviços externos e compartilhamento de dados',
    blocks: [
      'Para oferecer determinados recursos, o NexaTools Hub utiliza serviços externos.',
      { h: '4.1. Netlify — Hospedagem' },
      'Nosso site é hospedado pela Netlify, responsável pela disponibilização das páginas aos visitantes.',
      'Como parte da operação de hospedagem, informações técnicas de acesso, incluindo endereço IP e dados do navegador, podem ser processadas pela plataforma.',
      { h: '4.2. API de conversão de moedas' },
      'A ferramenta Conversor de Moedas consulta automaticamente uma API pública de cotações, disponibilizada em open.er-api.com.',
      'Essa consulta permite obter informações atualizadas sobre as taxas de câmbio.',
      'O valor digitado pelo usuário não é enviado nessa consulta. Entretanto, o serviço externo pode receber o endereço IP e informações técnicas da conexão.',
      { h: '4.3. Contato por e-mail' },
      'Ao utilizar o botão de contato, o navegador abre o aplicativo de e-mail configurado pelo próprio usuário.',
      'Caso o usuário decida enviar uma mensagem, informações como nome, endereço de e-mail e conteúdo da mensagem serão recebidas pela Nexa Digital para atendimento da solicitação.',
      'O envio depende da ação voluntária do usuário.',
      'Não comercializamos dados pessoais dos usuários.',
    ],
  },
  {
    title: '5. Cookies e tecnologias de rastreamento',
    blocks: [
      'Atualmente, o NexaTools Hub não utiliza cookies próprios, pixels publicitários ou ferramentas de análise de comportamento.',
      'Atualmente, também não há integração de anúncios publicitários ativa.',
      'Serviços externos, como a plataforma de hospedagem, podem realizar seus próprios processamentos técnicos, sujeitos às respectivas políticas de privacidade.',
      'Caso sejam implementados anúncios, ferramentas de análise ou tecnologias de rastreamento no futuro, esta política será atualizada.',
    ],
  },
  {
    title: '6. Finalidade do tratamento de dados',
    blocks: [
      'As informações eventualmente processadas são utilizadas para:',
      [
        'Disponibilizar e manter o funcionamento do site.',
        'Permitir a comunicação com os usuários.',
        'Garantir a segurança e a estabilidade dos serviços.',
        'Obter cotações de moedas por meio de serviços externos.',
        'Atender solicitações relacionadas à privacidade e aos direitos dos titulares.',
      ],
      'Os dados serão tratados de acordo com as finalidades informadas e as hipóteses legais aplicáveis da LGPD.',
    ],
  },
  {
    title: '7. Segurança das informações',
    blocks: [
      'A Nexa Digital busca adotar medidas técnicas e organizacionais adequadas para proteger as informações relacionadas ao funcionamento do NexaTools Hub.',
      'Entretanto, nenhum sistema conectado à internet pode garantir segurança absoluta.',
      'Recomendamos que os usuários mantenham seus dispositivos e navegadores atualizados e evitem utilizar equipamentos públicos para informações confidenciais.',
    ],
  },
  {
    title: '8. Direitos dos titulares',
    blocks: [
      'De acordo com a LGPD, os titulares de dados pessoais podem exercer, quando aplicável, direitos como:',
      [
        'Confirmação da existência de tratamento.',
        'Acesso aos dados pessoais.',
        'Correção de informações incompletas ou desatualizadas.',
        'Anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desconformidade com a legislação.',
        'Eliminação dos dados tratados com consentimento, observadas as exceções legais.',
        'Informação sobre compartilhamento de dados.',
        'Revogação do consentimento, quando aplicável.',
      ],
      'As solicitações podem ser encaminhadas pelo nosso canal oficial de contato.',
    ],
  },
  {
    title: '9. Serviços e funcionalidades futuras',
    blocks: [
      'O NexaTools Hub poderá receber novas funcionalidades e melhorias.',
      'Caso sejam implementados recursos como:',
      [
        'Cadastro e contas de usuários.',
        'Planos gratuitos e Premium.',
        'Processamento de pagamentos.',
        'Anúncios publicitários.',
        'Ferramentas de inteligência artificial.',
        'Sistemas de análise de acesso.',
      ],
      'Esta Política de Privacidade será revisada para explicar os novos tratamentos de dados, suas finalidades e os serviços envolvidos.',
    ],
  },
  {
    title: '10. Alterações nesta política',
    blocks: [
      'Esta política poderá ser atualizada periodicamente para refletir mudanças no funcionamento do NexaTools Hub, novas funcionalidades ou alterações na legislação aplicável.',
      'A data da última atualização será informada no início deste documento.',
      'Recomendamos que os usuários consultem esta página regularmente.',
    ],
  },
  {
    title: '11. Contato e privacidade',
    blocks: [
      'Caso tenha dúvidas, queira solicitar informações ou exercer seus direitos relacionados à proteção de dados pessoais, entre em contato:',
      { contact: true },
      'Estamos à disposição para receber solicitações e esclarecer dúvidas relacionadas à privacidade e ao tratamento de dados.',
    ],
  },
]

function renderBlock(b: Block, i: number): ReactNode {
  if (typeof b === 'string') return <p key={i} className="mb-3">{b}</p>
  if (Array.isArray(b)) {
    return <ul key={i} className="mb-3 list-disc space-y-1 pl-5">{b.map((li) => <li key={li}>{li}</li>)}</ul>
  }
  if ('h' in b) return <h3 key={i} className="mb-1 mt-4 text-lg font-semibold">{b.h}</h3>
  return (
    <div key={i} className="mb-3 grid gap-1 break-words rounded-2xl border border-bd bg-sf p-4">
      <b>Nexa Digital</b>
      <span>E-mail: <a className="text-ac underline" href="mailto:nexadigital.hub2026@gmail.com">nexadigital.hub2026@gmail.com</a></span>
      <span>Site: <a className="text-ac underline" href="https://nexatools-hub.netlify.app">https://nexatools-hub.netlify.app</a></span>
    </div>
  )
}

export function PrivacyPolicy() {
  return (
    <article>
      <h1 className="mb-1 text-3xl font-bold">Política de Privacidade</h1>
      <p className="font-semibold">Nexa Digital — NexaTools Hub</p>
      <p className="mb-6 text-sm text-mt">Última atualização: 2 de dezembro de 2026</p>
      {SECTIONS.map((s) => (
        <section key={s.title} className="mb-6">
          <h2 className="mb-2 text-xl font-semibold">{s.title}</h2>
          {s.blocks.map(renderBlock)}
        </section>
      ))}
      <hr className="my-6 border-bd" />
      <p className="text-mt">A Nexa Digital respeita sua privacidade e busca oferecer ferramentas digitais com transparência, responsabilidade e segurança.</p>
    </article>
  )
          }
