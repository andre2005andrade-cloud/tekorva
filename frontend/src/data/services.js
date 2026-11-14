// Serviços TEKORVA — conteúdo bilingue (PT-PT / EN)
export const SERVICES = [
  {
    id: "hardware",
    icon: "Cpu",
    pt: {
      title: "Reparação de Hardware",
      short: "Diagnóstico e reparação de computadores, portáteis e periféricos com rigor técnico.",
      description:
        "Identificamos a origem da avaria e repomos o funcionamento do teu equipamento com peças adequadas e testes de fiabilidade.",
      items: [
        "Reparação de computadores desktop",
        "Reparação de portáteis",
        "Diagnóstico de avarias",
        "Reparação de impressoras",
        "Diagnóstico e manutenção de UPS",
        "Reparação e substituição de ecrãs e monitores",
      ],
    },
    en: {
      title: "Hardware Repair",
      short: "Diagnosis and repair of computers, laptops and peripherals with technical precision.",
      description:
        "We pinpoint the root of the fault and restore your equipment with the right parts and reliability testing.",
      items: [
        "Desktop computer repair",
        "Laptop repair",
        "Fault diagnosis",
        "Printer repair",
        "UPS diagnosis and maintenance",
        "Screen and monitor repair and replacement",
      ],
    },
  },
  {
    id: "montagem",
    icon: "Wrench",
    pt: {
      title: "Montagem de Computadores",
      short: "Computadores personalizados, gaming e workstations à medida das tuas necessidades.",
      description:
        "Selecionamos e montamos os componentes certos para o teu orçamento e objetivo, com gestão de cabos cuidada.",
      items: [
        "Montagem de computadores personalizados",
        "PCs gaming",
        "Workstations",
        "Atualização de componentes",
        "Instalação de SSD e RAM",
        "Organização e gestão de cabos",
      ],
    },
    en: {
      title: "Custom PC Builds",
      short: "Custom-built computers, gaming rigs and workstations tailored to your needs.",
      description:
        "We select and assemble the right components for your budget and goal, with careful cable management.",
      items: [
        "Custom computer builds",
        "Gaming PCs",
        "Workstations",
        "Component upgrades",
        "SSD and RAM installation",
        "Cable organisation and management",
      ],
    },
  },
  {
    id: "manutencao",
    icon: "Settings",
    pt: {
      title: "Manutenção Informática",
      short: "Limpeza, otimização e configuração para manter o teu sistema rápido e estável.",
      description:
        "Mantemos o teu equipamento a funcionar de forma eficiente, com limpeza interna, software atualizado e desempenho otimizado.",
      items: [
        "Limpeza interna de computadores",
        "Substituição de pasta térmica",
        "Limpeza de portáteis",
        "Instalação e configuração de Windows",
        "Remoção de malware",
        "Otimização de desempenho",
      ],
    },
    en: {
      title: "IT Maintenance",
      short: "Cleaning, optimisation and setup to keep your system fast and stable.",
      description:
        "We keep your equipment running efficiently, with internal cleaning, updated software and optimised performance.",
      items: [
        "Internal computer cleaning",
        "Thermal paste replacement",
        "Laptop cleaning",
        "Windows installation and setup",
        "Malware removal",
        "Performance optimisation",
      ],
    },
  },
  {
    id: "assistencia",
    icon: "Headset",
    pt: {
      title: "Assistência Técnica",
      short: "Apoio informático ao domicílio e a empresas, redes e instalação de equipamentos.",
      description:
        "Damos resposta onde precisares, com assistência presencial, suporte a empresas e configuração de redes e equipamentos.",
      items: [
        "Assistência informática ao domicílio",
        "Suporte informático a empresas",
        "Instalação e configuração de impressoras",
        "Configuração de redes",
        "Instalação de equipamentos",
        "Manutenção informática preventiva",
      ],
    },
    en: {
      title: "Technical Support",
      short: "On-site and business IT support, networks and equipment installation.",
      description:
        "We respond wherever you need us, with on-site assistance, business support and network and equipment setup.",
      items: [
        "On-site IT assistance",
        "Business IT support",
        "Printer installation and setup",
        "Network configuration",
        "Equipment installation",
        "Preventive IT maintenance",
      ],
    },
  },
  {
    id: "digitais",
    icon: "Globe",
    pt: {
      title: "Soluções Digitais",
      short: "Desenvolvimento de websites, domínios e alojamento para a tua presença online.",
      description:
        "Criamos e mantemos websites profissionais, desde landing pages a sites institucionais, com configuração completa.",
      items: [
        "Desenvolvimento de websites",
        "Websites institucionais",
        "Landing pages",
        "Configuração de domínios e alojamento",
        "Manutenção de websites",
      ],
    },
    en: {
      title: "Digital Solutions",
      short: "Website development, domains and hosting for your online presence.",
      description:
        "We build and maintain professional websites, from landing pages to corporate sites, with full configuration.",
      items: [
        "Website development",
        "Corporate websites",
        "Landing pages",
        "Domain and hosting setup",
        "Website maintenance",
      ],
    },
  },
];

export const SERVICE_TYPES = [
  { value: "reparacao_pc", pt: "Reparação de PC", en: "PC Repair" },
  { value: "reparacao_portatil", pt: "Reparação de portátil", en: "Laptop Repair" },
  { value: "impressoras", pt: "Impressoras", en: "Printers" },
  { value: "ups", pt: "UPS", en: "UPS" },
  { value: "ecras_monitores", pt: "Ecrãs e monitores", en: "Screens and Monitors" },
  { value: "montagem", pt: "Montagem de computadores", en: "Custom PC Builds" },
  { value: "limpeza_manutencao", pt: "Limpeza e manutenção", en: "Cleaning and Maintenance" },
  { value: "assistencia", pt: "Assistência informática", en: "IT Assistance" },
  { value: "websites", pt: "Desenvolvimento de websites", en: "Website Development" },
  { value: "outro", pt: "Outro", en: "Other" },
];
