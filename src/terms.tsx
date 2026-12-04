import type { ReactNode } from 'react'

// PENDENCIA: preencher antes de publicar (nao publicar com colchetes).
const LAST_UPDATE = '4 de dezembro de 2026'

type Block = string | string[] | { contact: true }
interface Section { title: string; blocks: Block[] }

const SECTIONS: Section[] = [
  {
    title: '1. Aceitação e sobre estes Termos',
    blocks: [
      '1.1. Estes Termos de Uso regulam o acesso e a utilização do NexaTools Hub, plataforma de ferramentas digitais disponibilizada sob a marca Nexa Digital em https://nexatools-hub.netlify.app.',
      '1.2. Ao acessar ou utilizar o site, você declara que leu e compreendeu estes Termos. Se não concordar com eles, não utilize o site.',
      '1.3. Estes Termos devem ser lidos em conjunto com a Política de Privacidade, disponível na página /privacidade. Em relação ao tratamento de dados pessoais, prevalece a Política de Privacidade.',
    ],
  },
  {
    title: '2. Definições',
    blocks: [
      [
        'Site ou Plataforma: o NexaTools Hub e suas páginas.',
        'Ferramentas: os recursos disponibilizados no site, como contador de palavras, gerador de senhas, gerador de QR Code, calculadoras, conversor de moedas e lista de tarefas.',
        'Usuário: qualquer pessoa que acessa ou utiliza o site.',
        'Nexa Digital: marca responsável pelo NexaTools Hub.',
      ],
    ],
  },
  {
    title: '3. Descrição do serviço',
    blocks: [
      '3.1. O NexaTools Hub reúne ferramentas digitais gratuitas que, em regra, funcionam diretamente no navegador do usuário.',
      '3.2. Atualmente, o uso das ferramentas não exige cadastro, login ou pagamento.',
      '3.3. A Nexa Digital poderá adicionar, alterar, limitar ou retirar ferramentas e recursos, buscando reduzir impactos aos usuários e sem prejuízo de direitos previstos em lei.',
    ],
  },
  {
    title: '4. Condições de acesso e uso',
    blocks: [
      '4.1. O acesso depende de dispositivo, navegador e conexão com a internet fornecidos e custeados pelo usuário.',
      '4.2. O NexaTools Hub é um site de ferramentas de uso geral e não é direcionado a crianças. Menores de 18 anos devem utilizá-lo com a ciência e o acompanhamento de seus pais ou responsáveis. Atualmente, o uso das ferramentas não exige o fornecimento de dados pessoais e o site não possui anúncios ativos. Caso isso mude, estes Termos e a Política de Privacidade serão atualizados.',
      '4.3. O uso deve ser pessoal, lícito e de boa-fé. O conteúdo que o usuário insere ou gera nas ferramentas continua sendo dele.',
    ],
  },
  {
    title: '5. Responsabilidades do usuário',
    blocks: [
      'O usuário é responsável por:',
      [
        'Utilizar o site de acordo com a lei e com estes Termos.',
        'Verificar os resultados antes de tomar decisões importantes com base neles.',
        'Guardar com segurança as senhas geradas e não reutilizá-las em vários serviços.',
        'Revisar o conteúdo de QR Codes antes de usá-los ou divulgá-los.',
        'Não inserir dados pessoais ou informações confidenciais de terceiros sem autorização ou base legal.',
        'Fornecer informações verdadeiras ao entrar em contato com a Nexa Digital.',
        'Manter seu dispositivo e navegador atualizados e seguros.',
      ],
    ],
  },
  {
    title: '6. Uso proibido',
    blocks: [
      'É proibido:',
      [
        'Violar leis ou direitos de terceiros por meio do site.',
        'Usar as ferramentas para fraude, golpes, phishing, spam ou conteúdo enganoso ou ilícito, inclusive por meio de QR Codes.',
        'Tentar acessar sistemas, contas ou dados sem autorização.',
        'Interferir no funcionamento do site, sobrecarregá-lo ou realizar acessos automatizados abusivos.',
        'Burlar medidas de segurança ou explorar falhas.',
        'Copiar, modificar ou distribuir o site, sua marca ou seu código de forma que viole direitos, ou se passar pela Nexa Digital.',
      ],
    ],
  },
  {
    title: '7. Propriedade intelectual',
    blocks: [
      '7.1. Os elementos próprios do site, como a marca NexaTools Hub, o nome Nexa Digital, os logotipos, o design, os textos e o código desenvolvido pela Nexa Digital, pertencem à Nexa Digital ou a seus licenciantes e são protegidos pela legislação brasileira aplicável, em especial a Lei de Direitos Autorais (Lei nº 9.610/1998). Marcas, nomes e conteúdos de terceiros eventualmente mencionados no site, bem como bibliotecas de código aberto e serviços de terceiros, pertencem aos seus respectivos titulares e seguem seus próprios termos e licenças.',
      '7.2. É concedida ao usuário uma licença limitada, não exclusiva, intransferível e revogável para usar as ferramentas pelo navegador, para fins pessoais. Isso não representa cessão de direitos.',
      '7.3. A menção a marcas, serviços ou bibliotecas de terceiros tem caráter informativo e não indica parceria, patrocínio ou endosso.',
      '7.4. Quem identificar conteúdo do site que viole direitos autorais ou outros direitos pode escrever ao e-mail oficial informando o conteúdo, a titularidade do direito alegado e seus dados de contato. A Nexa Digital analisará o pedido e adotará as providências cabíveis.',
    ],
  },
  {
    title: '8. Serviços de terceiros',
    blocks: [
      '8.1. O site utiliza serviços externos: (a) a hospedagem pela Netlify, que pode processar informações técnicas de acesso, como endereço IP e dados do navegador; e (b) uma API pública de cotações de moedas (open.er-api.com), consultada automaticamente ao abrir o Conversor de Moedas, sem o envio do valor digitado. O site também pode conter links para páginas de terceiros.',
      '8.2. A Nexa Digital não controla os serviços de terceiros e, por isso, não garante sua disponibilidade, continuidade ou exatidão. Cada serviço é regido por seus próprios termos e políticas de privacidade. Se um serviço externo ficar indisponível, as ferramentas que dependem dele podem funcionar de forma limitada ou deixar de funcionar temporariamente. Mais informações sobre dados estão na Política de Privacidade.',
    ],
  },
  {
    title: '9. Natureza das informações e resultados',
    blocks: [
      '9.1. As ferramentas geram resultados automáticos e informativos, que podem conter imprecisões ou erros.',
      '9.2. Calculadoras e simulações têm caráter educativo e não constituem aconselhamento financeiro, contábil, tributário, jurídico ou recomendação de investimento.',
      '9.3. As cotações de moedas vêm de terceiros, podem estar defasadas e não devem ser a única base para operações financeiras. Quando a API estiver indisponível, o usuário pode informar a cotação manualmente; nesse caso, o resultado depende do valor informado por ele.',
      '9.4. O gerador de senhas funciona no próprio navegador, e as senhas geradas não são enviadas aos servidores da Nexa Digital. Cabe ao usuário armazená-las com segurança e adotar camadas adicionais de proteção.',
    ],
  },
  {
    title: '10. Disponibilidade do serviço',
    blocks: [
      '10.1. A Nexa Digital busca manter o site disponível, mas não garante funcionamento ininterrupto ou livre de falhas, que podem decorrer de manutenção, falhas de terceiros ou eventos fora de seu controle.',
      '10.2. O site poderá ser suspenso temporariamente para manutenção, atualização ou segurança.',
      '10.3. As tarefas da Lista de Tarefas ficam salvas no armazenamento local do navegador, no próprio dispositivo. Limpar os dados do navegador, trocar de dispositivo ou falhas técnicas podem causar sua perda. Recomendamos manter cópia do que for importante.',
    ],
  },
  {
    title: '11. Planos gratuitos e Premium',
    blocks: [
      '11.1. Atualmente, todas as ferramentas disponíveis são gratuitas. Não há cobrança, plano Premium nem sistema de assinatura ativo.',
      '11.2. A Nexa Digital poderá, no futuro, oferecer planos pagos, contas de usuário, recursos adicionais ou anúncios. Antes de qualquer contratação ou da ativação desses recursos, estes Termos e a Política de Privacidade serão atualizados, e serão informados com clareza os recursos, o preço, a forma de pagamento, a renovação, o cancelamento e os direitos do consumidor, inclusive o de arrependimento previsto em lei, quando aplicável. As novas condições não retroagem e não afetam direitos já adquiridos pelo usuário. Contratações já realizadas seguirão as condições informadas no momento da contratação, salvo concordância expressa do usuário ou imposição legal.',
      '11.3. A menção a possíveis recursos futuros não constitui promessa ou obrigação de lançamento.',
      '11.4. Mudanças no que é oferecido gratuitamente serão informadas no site e não afetarão direitos previstos em lei nem condições já contratadas em eventuais planos futuros.',
    ],
  },
  {
    title: '12. Suspensão, bloqueio e encerramento de acesso',
    blocks: [
      '12.1. Como atualmente não há contas de usuário, a Nexa Digital poderá adotar apenas medidas técnicas cabíveis, como restringir acessos abusivos ou retirar recursos do site.',
      '12.2. Essas medidas poderão ser adotadas em caso de violação destes Termos, uso proibido, reincidência, risco à segurança ou à estabilidade do site, ou ordem legal ou judicial.',
      '12.3. Quando necessário para proteger o site, terceiros ou cumprir a lei, a medida poderá ser aplicada sem aviso prévio. Nos demais casos, buscaremos comunicar quando houver meio de contato.',
      '12.4. O usuário pode solicitar a reavaliação de uma medida pelo e-mail oficial.',
      '12.5. Se contas de usuário forem criadas no futuro, estes Termos serão atualizados com regras específicas de suspensão, cancelamento e exclusão de dados.',
      '12.6. O usuário pode deixar de usar o site a qualquer momento.',
    ],
  },
  {
    title: '13. Limitação de responsabilidade',
    blocks: [
      '13.1. A Nexa Digital responde pelos danos que causar ao usuário, nos termos da lei. Dentro dos limites legais, ela não responde por danos que decorram exclusivamente de: (a) uso do site em desacordo com estes Termos; (b) decisões tomadas pelo usuário com base nos resultados das ferramentas, sem a devida verificação; (c) falhas de serviços de terceiros fora do controle razoável da Nexa Digital, quando não houver culpa dela; (d) falhas do dispositivo, do navegador ou da conexão do usuário; (e) perda de dados armazenados localmente por ação do usuário ou do navegador.',
      '13.2. Nada nestes Termos exclui ou limita a responsabilidade por dolo, nem direitos ou responsabilidades que a lei não permita excluir ou limitar, inclusive os direitos do consumidor previstos no Código de Defesa do Consumidor (Lei nº 8.078/1990).',
      '13.3. O usuário responde, nos termos da lei, pelos danos que causar à Nexa Digital ou a terceiros por uso do site em violação destes Termos ou da legislação.',
    ],
  },
  {
    title: '14. Privacidade e proteção de dados',
    blocks: [
      'O tratamento de dados pessoais segue a Política de Privacidade e a Lei Geral de Proteção de Dados (Lei nº 13.709/2018). Mensagens enviadas por e-mail à Nexa Digital serão tratadas conforme a Política. Pedidos relacionados aos direitos dos titulares devem ser enviados ao e-mail oficial.',
    ],
  },
  {
    title: '15. Alterações nestes Termos',
    blocks: [
      '15.1. Estes Termos poderão ser atualizados periodicamente. A data da última atualização aparece no início do documento.',
      '15.2. As mudanças valem a partir da publicação e não retroagem. Alterações relevantes serão destacadas no site.',
      '15.3. O uso do site após a publicação da nova versão indica ciência das mudanças. Quem não concordar deve deixar de usar o site.',
      '15.4. Mudanças que criem cobrança, alterem condições de planos pagos contratados ou criem novos tratamentos de dados serão comunicadas com antecedência e, quando exigido por lei, dependerão de consentimento ou aceite expresso.',
    ],
  },
  {
    title: '16. Legislação aplicável e foro',
    blocks: [
      '16.1. Estes Termos são regidos pela legislação brasileira.',
      '16.2. Antes de qualquer medida judicial, as partes buscarão resolver a questão de forma amigável pelo e-mail oficial.',
      '16.3. Para usuários consumidores, fica assegurado o foro do seu domicílio, nos termos da legislação consumerista. Nos demais casos, aplicam-se as regras legais de competência.',
    ],
  },
  {
    title: '17. Contato e suporte',
    blocks: [
      'Para dúvidas, problemas técnicos, sugestões, comunicações sobre direitos autorais ou solicitações de privacidade:',
      { contact: true },
      'Buscamos responder em prazo razoável.',
    ],
  },
]

function renderBlock(b: Block, i: number): ReactNode {
  if (typeof b === 'string') return <p key={i} className="mb-3">{b}</p>
  if (Array.isArray(b)) {
    return <ul key={i} className="mb-3 list-disc space-y-1 pl-5">{b.map((li) => <li key={li}>{li}</li>)}</ul>
  }
  return (
    <div key={i} className="mb-3 grid gap-1 break-words rounded-2xl border border-bd bg-sf p-4">
      <b>Nexa Digital</b>
      <span>E-mail: <a className="text-ac underline" href="mailto:nexadigital.hub2026@gmail.com">nexadigital.hub2026@gmail.com</a></span>
      <span>Site: <a className="text-ac underline" href="https://nexatools-hub.netlify.app">https://nexatools-hub.netlify.app</a></span>
    </div>
  )
}

export function TermsOfUse() {
  return (
    <article>
      <h1 className="mb-1 text-3xl font-bold">Termos de Uso</h1>
      <p className="font-semibold">Nexa Digital — NexaTools Hub</p>
      <p className="mb-6 text-sm text-mt">Última atualização: {LAST_UPDATE}</p>
      {SECTIONS.map((s) => (
        <section key={s.title} className="mb-6">
          <h2 className="mb-2 text-xl font-semibold">{s.title}</h2>
          {s.blocks.map(renderBlock)}
        </section>
      ))}
      <hr className="my-6 border-bd" />
      <p className="text-mt">A Nexa Digital busca oferecer ferramentas digitais com transparência, responsabilidade e respeito aos usuários.</p>
    </article>
  )
          }
