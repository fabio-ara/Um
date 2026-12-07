/** Banco editorial do pacote Um repertório guiado 1.0.0, 2026-12-07. Textos preservados; não contém dados de estudantes. */
export const guidedBankData = {
  "schema_version": "um-guided-repertoire-bank/1",
  "bank_id": "UM-REPERTORIO-GUIADO-20261207",
  "version": 1,
  "language": "pt-BR",
  "themes": [
    {
      "id": "cozinha",
      "label": "Cozinha e comida"
    },
    {
      "id": "musica",
      "label": "Música"
    },
    {
      "id": "livros",
      "label": "Livros e histórias"
    },
    {
      "id": "filmes",
      "label": "Filmes e séries"
    },
    {
      "id": "jogos",
      "label": "Jogos"
    },
    {
      "id": "ideias",
      "label": "Ideias, filosofia e tradições"
    },
    {
      "id": "atividades",
      "label": "Atividades e trabalho"
    },
    {
      "id": "lugares",
      "label": "Lugares"
    },
    {
      "id": "pessoas",
      "label": "Pessoas e experiências"
    },
    {
      "id": "estudos",
      "label": "O que já estudei"
    }
  ],
  "policy": {
    "all_questions_optional": true,
    "minimum_references": 0,
    "minimum_words": 0,
    "ai_between_questions": false,
    "offline_branching": true,
    "export_authorization_separate": true,
    "self_report_is_not_verified_biography": true,
    "permanence_score": false,
    "do_not_autofill_from_theme_or_popularity": true,
    "do_not_expand_entire_bank_automatically": true,
    "scope_resolution": "reference: registro atualmente editado; theme: respostas do tema pertencente a esse registro, no mesmo perfil. Nunca resolver uma pergunta de referência a partir de outro registro.",
    "skip_semantics": "Pular não preenche valor, não conta como answered e não se converte em nenhuma alternativa.",
    "exclusive_multi_semantics": "Alternativa exclusive selecionada limpa as demais; selecionar outra alternativa limpa as exclusive. O dado enviado nunca contém ambas.",
    "custom_semantics": "allow_custom oferece um campo curto opcional para uma alternativa própria; não gera opções com IA nem cria ramo por interpretação do texto.",
    "editorial_order_semantics": "order organiza o banco e permite validar dependências; não é a ordem obrigatória de apresentação."
  },
  "questions": [
    {
      "id": "RGC-001",
      "theme_id": "common",
      "scope": "reference",
      "order": 10,
      "stage": "identify",
      "type": "short_text",
      "prompt": "O que vem à sua lembrança e você gostaria de registrar?",
      "required": false,
      "when": null,
      "memory_target": "reference.label",
      "authoring_use": "Identificar a referência que a pessoa reconhece; aceitar descrição sem exigir nome exato.",
      "hint": "Pode ser um nome, um apelido ou uma descrição curta."
    },
    {
      "id": "RGC-002",
      "theme_id": "common",
      "scope": "reference",
      "order": 20,
      "stage": "meaning",
      "type": "single",
      "prompt": "Esta referência faz parte da sua vida hoje?",
      "required": false,
      "when": null,
      "memory_target": "reference.current_presence",
      "authoring_use": "Distinguir presença atual de importância histórica; não pressupor que uma preferência antiga permanece.",
      "options": [
        {
          "id": "presente",
          "label": "Sim, faz parte hoje"
        },
        {
          "id": "passada",
          "label": "Fez parte antes, mas hoje não"
        },
        {
          "id": "nao_situo",
          "label": "Não consigo dizer agora"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RGC-003",
      "theme_id": "common",
      "scope": "reference",
      "order": 30,
      "stage": "meaning",
      "type": "single",
      "prompt": "Qual descrição combina mais com o tempo que você conhece esta referência?",
      "required": false,
      "when": null,
      "memory_target": "reference.duration_self_report",
      "authoring_use": "Registrar duração declarada como pista facultativa, sem calcular estabilidade ou exigir datas.",
      "options": [
        {
          "id": "recente",
          "label": "Conheci há pouco tempo"
        },
        {
          "id": "algum_tempo",
          "label": "Já conheço há algum tempo"
        },
        {
          "id": "longa_historia",
          "label": "Conheço há bastante tempo"
        },
        {
          "id": "nao_situo",
          "label": "Não sei situar"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RGC-004",
      "theme_id": "common",
      "scope": "reference",
      "order": 40,
      "stage": "meaning",
      "type": "single",
      "prompt": "Você costuma voltar a esta referência?",
      "required": false,
      "when": null,
      "memory_target": "reference.return_self_report",
      "authoring_use": "Distinguir contato recorrente de lembrança pontual, sem desvalorizar experiências únicas.",
      "options": [
        {
          "id": "frequente",
          "label": "Volto com frequência"
        },
        {
          "id": "ocasional",
          "label": "Volto de vez em quando"
        },
        {
          "id": "raro",
          "label": "Quase nunca volto"
        },
        {
          "id": "nao_situo",
          "label": "Não sei dizer"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RGC-005",
      "theme_id": "common",
      "scope": "reference",
      "order": 50,
      "stage": "meaning",
      "type": "multi",
      "prompt": "O que esta referência representa para você?",
      "required": false,
      "when": null,
      "memory_target": "reference.declared_meaning",
      "authoring_use": "Recolher o significado que o titular escolhe declarar; não deduzir significado por popularidade ou tempo.",
      "options": [
        {
          "id": "prazer",
          "label": "Algo de que gosto"
        },
        {
          "id": "cotidiano",
          "label": "Uma parte conhecida do meu cotidiano"
        },
        {
          "id": "aprendizado",
          "label": "Algo que aprendi"
        },
        {
          "id": "convivio",
          "label": "Uma forma de conviver com alguém"
        },
        {
          "id": "ideia",
          "label": "Uma ideia que considero importante"
        },
        {
          "id": "fase",
          "label": "Uma lembrança de uma fase da vida"
        },
        {
          "id": "interesse_passado",
          "label": "Algo que já foi importante para mim"
        },
        {
          "id": "nenhuma",
          "label": "Nenhuma destas descrições",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RGC-006",
      "theme_id": "common",
      "scope": "reference",
      "order": 60,
      "stage": "meaning",
      "type": "single",
      "prompt": "Você gostaria de encontrar esta referência em exemplos de estudo?",
      "required": false,
      "when": null,
      "memory_target": "reference.reuse_preference",
      "authoring_use": "Registrar preferência de reaproveitamento, separada da autorização para exportar dados ao autor/MCP.",
      "options": [
        {
          "id": "sim",
          "label": "Sim"
        },
        {
          "id": "nao",
          "label": "Não"
        },
        {
          "id": "ainda_nao_sei",
          "label": "Ainda não sei"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RGC-007",
      "theme_id": "common",
      "scope": "reference",
      "order": 70,
      "stage": "familiarity",
      "type": "multi",
      "prompt": "O que você consegue lembrar desta referência agora?",
      "required": false,
      "when": null,
      "memory_target": "reference.recalled_aspects",
      "authoring_use": "Distinguir os aspectos reconhecíveis de um título conhecido; não inferir domínio pelo gosto.",
      "options": [
        {
          "id": "situacao",
          "label": "Uma situação concreta"
        },
        {
          "id": "funcionamento",
          "label": "Como alguma coisa funciona"
        },
        {
          "id": "ideia",
          "label": "Uma ideia ou significado"
        },
        {
          "id": "sequencia",
          "label": "Uma sequência de acontecimentos ou etapas"
        },
        {
          "id": "relacao",
          "label": "Uma relação entre coisas ou pessoas"
        },
        {
          "id": "nome_apenas",
          "label": "Só o nome",
          "exclusive": true
        },
        {
          "id": "nada_agora",
          "label": "Não lembro de detalhes agora",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RGC-008",
      "theme_id": "common",
      "scope": "reference",
      "order": 80,
      "stage": "detail",
      "type": "short_text",
      "prompt": "Que detalhe desta referência é fácil de lembrar?",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RGC-007",
            "operator": "includes",
            "value": "situacao"
          },
          {
            "question_id": "RGC-007",
            "operator": "includes",
            "value": "funcionamento"
          },
          {
            "question_id": "RGC-007",
            "operator": "includes",
            "value": "ideia"
          },
          {
            "question_id": "RGC-007",
            "operator": "includes",
            "value": "sequencia"
          },
          {
            "question_id": "RGC-007",
            "operator": "includes",
            "value": "relacao"
          }
        ]
      },
      "memory_target": "reference.concrete_cue",
      "authoring_use": "Obter um apoio concreto de reconhecimento ou relação, usando enunciado estático pertinente ao aspecto marcado, sem pedir que a pessoa relate tudo."
    },
    {
      "id": "RGC-009",
      "theme_id": "common",
      "scope": "reference",
      "order": 90,
      "stage": "meaning",
      "type": "short_text",
      "prompt": "A que fase da sua vida você associa esta referência?",
      "required": false,
      "when": {
        "question_id": "RGC-005",
        "operator": "includes",
        "value": "fase"
      },
      "memory_target": "reference.life_context",
      "authoring_use": "Registrar uma associação histórica declarada, sem datas exatas, idade ou interpretação psicológica.",
      "hint": "Uma descrição como “quando eu estudava” é suficiente."
    },
    {
      "id": "RGC-010",
      "theme_id": "common",
      "scope": "reference",
      "order": 100,
      "stage": "meaning",
      "type": "short_text",
      "prompt": "Com quem você associa esta referência?",
      "required": false,
      "when": {
        "question_id": "RGC-005",
        "operator": "includes",
        "value": "convivio"
      },
      "memory_target": "reference.associated_person_label",
      "authoring_use": "Permitir associação voluntária a alguém sem exigir identidade civil, contato ou detalhes íntimos.",
      "hint": "Pode usar um apelido ou indicar apenas a relação entre vocês."
    },
    {
      "id": "RGC-011",
      "theme_id": "common",
      "scope": "reference",
      "order": 110,
      "stage": "detail",
      "type": "long_text",
      "prompt": "Quer contar uma situação ligada a esta referência?",
      "required": false,
      "when": {
        "question_id": "RGC-007",
        "operator": "includes",
        "value": "situacao"
      },
      "memory_target": "reference.voluntary_episode",
      "authoring_use": "Guardar o relato livre original somente quando a pessoa quiser desenvolvê-lo; não é prova de memória correta.",
      "hint": "Conte só a parte que desejar. Não precisa ser um acontecimento extraordinário."
    },
    {
      "id": "RGC-012",
      "theme_id": "common",
      "scope": "reference",
      "order": 120,
      "stage": "familiarity",
      "type": "single",
      "prompt": "Quanto apoio você precisaria para reconhecer esta referência numa explicação?",
      "required": false,
      "when": null,
      "memory_target": "reference.context_support_preference",
      "authoring_use": "Escolher uma contextualização proporcional ao que a pessoa declara reconhecer, sem tratar autodeclaração como domínio.",
      "options": [
        {
          "id": "sem_lembrete",
          "label": "Reconheceria sem um lembrete"
        },
        {
          "id": "lembrete_curto",
          "label": "Precisaria de um lembrete curto"
        },
        {
          "id": "apresentacao",
          "label": "Precisaria que ela fosse apresentada"
        },
        {
          "id": "nao_sei",
          "label": "Não sei dizer"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RGC-013",
      "theme_id": "common",
      "scope": "reference",
      "order": 130,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Com que outra referência conhecida você compara esta?",
      "required": false,
      "when": null,
      "memory_target": "reference.comparison_label",
      "authoring_use": "Registrar uma ligação proposta pelo próprio titular, sem fabricar redes de associação."
    },
    {
      "id": "RGC-014",
      "theme_id": "common",
      "scope": "reference",
      "order": 140,
      "stage": "relation",
      "type": "long_text",
      "prompt": "Em que essas duas referências se parecem ou se diferenciam para você?",
      "required": false,
      "when": {
        "question_id": "RGC-013",
        "operator": "answered"
      },
      "memory_target": "reference.comparison_relation",
      "authoring_use": "Preservar uma relação expressa pela pessoa; o autor deve verificar adequação antes de usá-la para ensinar."
    },
    {
      "id": "RGC-015",
      "theme_id": "common",
      "scope": "reference",
      "order": 150,
      "stage": "meaning",
      "type": "single",
      "prompt": "Comparando com quando a conheceu, como está seu interesse por esta referência hoje?",
      "required": false,
      "when": null,
      "memory_target": "reference.interest_change_self_report",
      "authoring_use": "Permitir atualização sem apagar a relevância histórica; não transformar duração em imutabilidade.",
      "options": [
        {
          "id": "aumentou",
          "label": "Está maior"
        },
        {
          "id": "diminuiu",
          "label": "Está menor"
        },
        {
          "id": "semelhante",
          "label": "Está parecido"
        },
        {
          "id": "nao_sei",
          "label": "Não consigo comparar agora"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RGC-016",
      "theme_id": "common",
      "scope": "reference",
      "order": 160,
      "stage": "detail",
      "type": "multi",
      "prompt": "De onde vêm os detalhes da situação que você contou?",
      "required": false,
      "when": {
        "question_id": "RGC-011",
        "operator": "answered"
      },
      "memory_target": "reference.episode_source_self_report",
      "authoring_use": "Distinguir experiência, relato, registro e imaginação declarados; não atestar verdade autobiográfica.",
      "options": [
        {
          "id": "vivi",
          "label": "Do que vivi"
        },
        {
          "id": "ouvi",
          "label": "Do que outra pessoa contou"
        },
        {
          "id": "registro",
          "label": "De fotos, textos ou outros registros"
        },
        {
          "id": "obra",
          "label": "De uma obra ou história"
        },
        {
          "id": "imaginei",
          "label": "De detalhes que imaginei"
        },
        {
          "id": "nao_lembro",
          "label": "Não lembro a origem",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RCO-001",
      "theme_id": "cozinha",
      "scope": "theme",
      "order": 170,
      "stage": "entry",
      "type": "multi",
      "prompt": "O que faz parte do seu contato com comida?",
      "required": false,
      "when": null,
      "memory_target": "theme.cozinha.contact",
      "authoring_use": "Escolher ramos de preparo, escolha ou organização sem presumir que gostar de comer significa cozinhar.",
      "options": [
        {
          "id": "cozinhar",
          "label": "Preparar comida"
        },
        {
          "id": "comer_fora",
          "label": "Comer fora"
        },
        {
          "id": "escolher",
          "label": "Escolher pratos"
        },
        {
          "id": "receitas",
          "label": "Ver ou guardar receitas"
        },
        {
          "id": "ingredientes",
          "label": "Conhecer ingredientes"
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RCO-002",
      "theme_id": "cozinha",
      "scope": "reference",
      "order": 180,
      "stage": "entry",
      "type": "single",
      "prompt": "O que você quer registrar agora?",
      "required": false,
      "when": null,
      "memory_target": "reference.kind",
      "authoring_use": "Escolher a referência desta rodada, sem limitar os demais interesses.",
      "options": [
        {
          "id": "prato",
          "label": "Um prato ou preparo"
        },
        {
          "id": "ingrediente",
          "label": "Um ingrediente"
        },
        {
          "id": "receita",
          "label": "Uma receita"
        },
        {
          "id": "lugar",
          "label": "Um lugar ligado à comida"
        },
        {
          "id": "tecnica",
          "label": "Um jeito de preparar"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RCO-003",
      "theme_id": "cozinha",
      "scope": "reference",
      "order": 190,
      "stage": "familiarity",
      "type": "single",
      "prompt": "Você já preparou isso?",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RCO-002",
            "operator": "equals",
            "value": "prato"
          },
          {
            "question_id": "RCO-002",
            "operator": "equals",
            "value": "receita"
          },
          {
            "question_id": "RCO-002",
            "operator": "equals",
            "value": "tecnica"
          }
        ]
      },
      "memory_target": "reference.cooking.experience",
      "authoring_use": "Não atribuir experiência de preparo a quem apenas conhece ou aprecia o prato.",
      "options": [
        {
          "id": "sim",
          "label": "Sim"
        },
        {
          "id": "nao",
          "label": "Não"
        },
        {
          "id": "nao_lembro",
          "label": "Não lembro"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RCO-004",
      "theme_id": "cozinha",
      "scope": "reference",
      "order": 200,
      "stage": "familiarity",
      "type": "multi",
      "prompt": "Quais partes desse preparo você lembra?",
      "required": false,
      "when": {
        "question_id": "RCO-003",
        "operator": "equals",
        "value": "sim"
      },
      "memory_target": "reference.cooking.recalled_parts",
      "authoring_use": "Selecionar relações concretas disponíveis para explicar etapas e componentes.",
      "options": [
        {
          "id": "ingredientes",
          "label": "Os ingredientes"
        },
        {
          "id": "etapas",
          "label": "As etapas"
        },
        {
          "id": "ordem",
          "label": "A ordem de algumas etapas"
        },
        {
          "id": "ponto",
          "label": "Como percebo que ficou pronto"
        },
        {
          "id": "substituicoes",
          "label": "Algumas substituições"
        },
        {
          "id": "nada",
          "label": "Não lembro de partes do preparo",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RCO-005",
      "theme_id": "cozinha",
      "scope": "reference",
      "order": 210,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Qual etapa do preparo você lembra primeiro?",
      "required": false,
      "when": {
        "question_id": "RCO-004",
        "operator": "includes",
        "value": "etapas"
      },
      "memory_target": "reference.cooking.recalled_step",
      "authoring_use": "Obter uma etapa concreta sem exigir receita completa."
    },
    {
      "id": "RCO-006",
      "theme_id": "cozinha",
      "scope": "reference",
      "order": 220,
      "stage": "relation",
      "type": "single",
      "prompt": "Nesse preparo, alguma etapa precisa esperar outra terminar?",
      "required": false,
      "when": {
        "question_id": "RCO-004",
        "operator": "includes",
        "value": "ordem"
      },
      "memory_target": "reference.cooking.dependency_present",
      "authoring_use": "Identificar se uma dependência de etapas é familiar antes de usá-la como exemplo.",
      "options": [
        {
          "id": "sim",
          "label": "Sim"
        },
        {
          "id": "nao",
          "label": "Não"
        },
        {
          "id": "nao_lembro",
          "label": "Não lembro"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RCO-007",
      "theme_id": "cozinha",
      "scope": "reference",
      "order": 230,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Qual etapa precisa esperar qual outra?",
      "required": false,
      "when": {
        "question_id": "RCO-006",
        "operator": "equals",
        "value": "sim"
      },
      "memory_target": "reference.cooking.dependency",
      "authoring_use": "Recolher a relação de dependência declarada; não deduzir ciência dos alimentos."
    },
    {
      "id": "RCO-008",
      "theme_id": "cozinha",
      "scope": "reference",
      "order": 240,
      "stage": "meaning",
      "type": "multi",
      "prompt": "O que costuma importar quando você escolhe esse prato ou preparo?",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RCO-002",
            "operator": "equals",
            "value": "prato"
          },
          {
            "question_id": "RCO-002",
            "operator": "equals",
            "value": "receita"
          },
          {
            "question_id": "RCO-002",
            "operator": "equals",
            "value": "tecnica"
          }
        ]
      },
      "memory_target": "reference.cooking.selection_reasons",
      "authoring_use": "Conhecer critérios reais de escolha, sem supor que todos são afetivos ou utilitários.",
      "options": [
        {
          "id": "sabor",
          "label": "O sabor"
        },
        {
          "id": "textura",
          "label": "A textura"
        },
        {
          "id": "praticidade",
          "label": "A praticidade"
        },
        {
          "id": "ocasiao",
          "label": "A ocasião"
        },
        {
          "id": "companhia",
          "label": "A companhia"
        },
        {
          "id": "familiaridade",
          "label": "Já conhecê-lo"
        },
        {
          "id": "ingredientes",
          "label": "Os ingredientes disponíveis"
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RCO-009",
      "theme_id": "cozinha",
      "scope": "reference",
      "order": 250,
      "stage": "detail",
      "type": "short_text",
      "prompt": "Qual ingrediente você associa mais facilmente a essa referência?",
      "required": false,
      "when": {
        "question_id": "RCO-004",
        "operator": "includes",
        "value": "ingredientes"
      },
      "memory_target": "reference.cooking.ingredient_anchor",
      "authoring_use": "Obter elemento concreto conhecido sem inventar receita ou quantidades."
    },
    {
      "id": "RCO-010",
      "theme_id": "cozinha",
      "scope": "reference",
      "order": 260,
      "stage": "relation",
      "type": "multi",
      "prompt": "Como você costuma encontrar uma receita que já conhece?",
      "required": false,
      "when": {
        "all": [
          {
            "question_id": "RCO-001",
            "operator": "includes",
            "value": "receitas"
          },
          {
            "question_id": "RCO-002",
            "operator": "equals",
            "value": "receita"
          }
        ]
      },
      "memory_target": "reference.cooking.retrieval",
      "authoring_use": "Apoiar exemplos sobre busca, identificação e organização em uma prática declarada.",
      "options": [
        {
          "id": "memoria",
          "label": "Lembro como fazer"
        },
        {
          "id": "caderno",
          "label": "Procuro num caderno ou livro"
        },
        {
          "id": "arquivo",
          "label": "Procuro num arquivo ou aplicativo"
        },
        {
          "id": "pessoa",
          "label": "Pergunto a alguém"
        },
        {
          "id": "busca",
          "label": "Faço uma busca"
        },
        {
          "id": "nao_costumo",
          "label": "Não costumo procurar receitas",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RCO-011",
      "theme_id": "cozinha",
      "scope": "reference",
      "order": 270,
      "stage": "relation",
      "type": "short_text",
      "prompt": "O que você procura primeiro para reconhecer essa receita?",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RCO-010",
            "operator": "includes",
            "value": "caderno"
          },
          {
            "question_id": "RCO-010",
            "operator": "includes",
            "value": "arquivo"
          },
          {
            "question_id": "RCO-010",
            "operator": "includes",
            "value": "busca"
          }
        ]
      },
      "memory_target": "reference.cooking.retrieval_cue",
      "authoring_use": "Obter pista de recuperação concreta, como nome ou ingrediente, sem obrigar conhecimento técnico."
    },
    {
      "id": "RCO-012",
      "theme_id": "cozinha",
      "scope": "reference",
      "order": 280,
      "stage": "detail",
      "type": "long_text",
      "prompt": "Se quiser, conte uma parte do preparo do seu jeito.",
      "required": false,
      "when": {
        "question_id": "RCO-003",
        "operator": "equals",
        "value": "sim"
      },
      "memory_target": "reference.cooking.voluntary_explanation",
      "authoring_use": "Conservar linguagem e relações próprias sem exigir redação completa ou avaliar gramática."
    },
    {
      "id": "RMU-001",
      "theme_id": "musica",
      "scope": "theme",
      "order": 290,
      "stage": "entry",
      "type": "multi",
      "prompt": "O que faz parte do seu contato com música?",
      "required": false,
      "when": null,
      "memory_target": "theme.musica.contact",
      "authoring_use": "Abrir ramos coerentes com práticas declaradas, sem reduzir gosto a um gênero.",
      "options": [
        {
          "id": "ouvir",
          "label": "Ouvir"
        },
        {
          "id": "letras",
          "label": "Procurar letras ou traduções"
        },
        {
          "id": "playlists",
          "label": "Organizar playlists"
        },
        {
          "id": "tocar",
          "label": "Tocar ou cantar"
        },
        {
          "id": "conversar",
          "label": "Conversar sobre músicas"
        },
        {
          "id": "versoes",
          "label": "Comparar versões"
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RMU-002",
      "theme_id": "musica",
      "scope": "reference",
      "order": 300,
      "stage": "entry",
      "type": "single",
      "prompt": "O que você quer registrar agora?",
      "required": false,
      "when": null,
      "memory_target": "reference.kind",
      "authoring_use": "Escolher uma referência musical nesta rodada, sem afirmar preferência exclusiva.",
      "options": [
        {
          "id": "musica",
          "label": "Uma música"
        },
        {
          "id": "artista",
          "label": "Um artista ou grupo"
        },
        {
          "id": "album",
          "label": "Um álbum"
        },
        {
          "id": "playlist",
          "label": "Uma playlist"
        },
        {
          "id": "instrumento",
          "label": "Um instrumento ou modo de tocar"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RMU-003",
      "theme_id": "musica",
      "scope": "reference",
      "order": 310,
      "stage": "familiarity",
      "type": "multi",
      "prompt": "O que você reconhece nessa referência musical?",
      "required": false,
      "when": null,
      "memory_target": "reference.music.recalled_aspects",
      "authoring_use": "Distinguir melodia, ideia, organização e título para não presumir familiaridade com tudo.",
      "options": [
        {
          "id": "melodia",
          "label": "A melodia"
        },
        {
          "id": "ritmo",
          "label": "O ritmo"
        },
        {
          "id": "voz",
          "label": "Uma voz"
        },
        {
          "id": "instrumentos",
          "label": "Alguns instrumentos"
        },
        {
          "id": "ideia_letra",
          "label": "Uma ideia da letra"
        },
        {
          "id": "trecho",
          "label": "Um trecho"
        },
        {
          "id": "conjunto",
          "label": "As músicas reunidas"
        },
        {
          "id": "nome",
          "label": "Só o nome",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RMU-004",
      "theme_id": "musica",
      "scope": "reference",
      "order": 320,
      "stage": "meaning",
      "type": "multi",
      "prompt": "Em que situações você costuma ouvir essa referência?",
      "required": false,
      "when": null,
      "memory_target": "reference.music.listening_contexts",
      "authoring_use": "Recolher contexto cotidiano voluntário sem pedir horários ou rotinas exatas.",
      "options": [
        {
          "id": "deslocamento",
          "label": "Em deslocamentos"
        },
        {
          "id": "tarefas",
          "label": "Enquanto faço tarefas"
        },
        {
          "id": "atencao",
          "label": "Quando paro para ouvir"
        },
        {
          "id": "encontro",
          "label": "Em encontros com outras pessoas"
        },
        {
          "id": "atividade",
          "label": "Durante alguma atividade"
        },
        {
          "id": "passado",
          "label": "Eu costumava ouvir antes"
        },
        {
          "id": "nao_ouco",
          "label": "Não costumo ouvi-la",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RMU-005",
      "theme_id": "musica",
      "scope": "reference",
      "order": 330,
      "stage": "relation",
      "type": "multi",
      "prompt": "Como você decide quais músicas entram nessa playlist?",
      "required": false,
      "when": {
        "question_id": "RMU-002",
        "operator": "equals",
        "value": "playlist"
      },
      "memory_target": "reference.music.selection_rules",
      "authoring_use": "Obter critérios familiares de seleção sem inferir domínio de filtros ou bancos de dados.",
      "options": [
        {
          "id": "ocasiao",
          "label": "Pela ocasião"
        },
        {
          "id": "artista",
          "label": "Pelo artista"
        },
        {
          "id": "estilo",
          "label": "Pelo estilo"
        },
        {
          "id": "significado",
          "label": "Pelo significado que têm para mim"
        },
        {
          "id": "ritmo",
          "label": "Pelo ritmo"
        },
        {
          "id": "lembranca",
          "label": "Pelas lembranças associadas"
        },
        {
          "id": "sem_criterio",
          "label": "Não sigo um critério definido",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RMU-006",
      "theme_id": "musica",
      "scope": "reference",
      "order": 340,
      "stage": "relation",
      "type": "single",
      "prompt": "Você costuma mudar a ordem das músicas nessa playlist?",
      "required": false,
      "when": {
        "question_id": "RMU-002",
        "operator": "equals",
        "value": "playlist"
      },
      "memory_target": "reference.music.reorders",
      "authoring_use": "Distinguir reorganização do conjunto e seleção de seus itens numa prática declarada.",
      "options": [
        {
          "id": "sim",
          "label": "Sim"
        },
        {
          "id": "nao",
          "label": "Não"
        },
        {
          "id": "nao_lembro",
          "label": "Não lembro"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RMU-007",
      "theme_id": "musica",
      "scope": "reference",
      "order": 350,
      "stage": "relation",
      "type": "short_text",
      "prompt": "O que costuma orientar essa mudança de ordem?",
      "required": false,
      "when": {
        "question_id": "RMU-006",
        "operator": "equals",
        "value": "sim"
      },
      "memory_target": "reference.music.ordering_rule",
      "authoring_use": "Registrar o critério próprio de ordenação sem atribuir critério inexistente."
    },
    {
      "id": "RMU-008",
      "theme_id": "musica",
      "scope": "reference",
      "order": 360,
      "stage": "detail",
      "type": "short_text",
      "prompt": "Que ideia dessa letra você lembra?",
      "required": false,
      "when": {
        "question_id": "RMU-003",
        "operator": "includes",
        "value": "ideia_letra"
      },
      "memory_target": "reference.music.lyric_idea_self_report",
      "authoring_use": "Recolher interpretação ou lembrança em palavras próprias; a autoria deve distinguir isso da obra e conferir fontes.",
      "hint": "Pode explicar com suas palavras, sem transcrever a letra."
    },
    {
      "id": "RMU-009",
      "theme_id": "musica",
      "scope": "reference",
      "order": 370,
      "stage": "familiarity",
      "type": "single",
      "prompt": "Você conhece mais de uma versão dessa música?",
      "required": false,
      "when": {
        "question_id": "RMU-002",
        "operator": "equals",
        "value": "musica"
      },
      "memory_target": "reference.music.knows_versions",
      "authoring_use": "Abrir comparação somente quando a pessoa declara conhecer versões.",
      "options": [
        {
          "id": "sim",
          "label": "Sim"
        },
        {
          "id": "nao",
          "label": "Não"
        },
        {
          "id": "nao_lembro",
          "label": "Não lembro"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RMU-010",
      "theme_id": "musica",
      "scope": "reference",
      "order": 380,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Que diferença entre essas versões você percebe?",
      "required": false,
      "when": {
        "question_id": "RMU-009",
        "operator": "equals",
        "value": "sim"
      },
      "memory_target": "reference.music.version_difference",
      "authoring_use": "Aproveitar contraste perceptível declarado, sem criar uma hierarquia de gosto."
    },
    {
      "id": "RMU-011",
      "theme_id": "musica",
      "scope": "reference",
      "order": 390,
      "stage": "relation",
      "type": "multi",
      "prompt": "Quando você toca ou canta, o que consegue reconhecer nessa referência?",
      "required": false,
      "when": {
        "question_id": "RMU-001",
        "operator": "includes",
        "value": "tocar"
      },
      "memory_target": "reference.music.performance_relations",
      "authoring_use": "Identificar operações ou padrões familiares sem deduzir formação musical.",
      "options": [
        {
          "id": "entrada",
          "label": "O momento de começar"
        },
        {
          "id": "repeticao",
          "label": "Uma parte que se repete"
        },
        {
          "id": "sequencia",
          "label": "A sequência das partes"
        },
        {
          "id": "mudanca",
          "label": "Uma mudança de ritmo ou intensidade"
        },
        {
          "id": "combinacao",
          "label": "Como partes diferentes se combinam"
        },
        {
          "id": "nada",
          "label": "Nenhuma dessas coisas",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RMU-012",
      "theme_id": "musica",
      "scope": "reference",
      "order": 400,
      "stage": "meaning",
      "type": "long_text",
      "prompt": "Se quiser, conte o que essa referência musical representa para você hoje.",
      "required": false,
      "when": {
        "all": [
          {
            "question_id": "RGC-002",
            "operator": "equals",
            "value": "presente"
          },
          {
            "any": [
              {
                "question_id": "RGC-005",
                "operator": "includes",
                "value": "prazer"
              },
              {
                "question_id": "RGC-005",
                "operator": "includes",
                "value": "ideia"
              },
              {
                "question_id": "RGC-005",
                "operator": "includes",
                "value": "convivio"
              }
            ]
          }
        ]
      },
      "memory_target": "reference.music.voluntary_meaning",
      "authoring_use": "Guardar o sentido pessoal nas palavras do titular; não solicitar intimidade nem presumir permanência."
    },
    {
      "id": "RLI-001",
      "theme_id": "livros",
      "scope": "theme",
      "order": 410,
      "stage": "entry",
      "type": "multi",
      "prompt": "Como as histórias costumam aparecer na sua vida?",
      "required": false,
      "when": null,
      "memory_target": "theme.livros.contact",
      "authoring_use": "Escolher a forma de contato sem exigir leitura formal ou gosto por ficção.",
      "options": [
        {
          "id": "leio",
          "label": "Leio"
        },
        {
          "id": "ouco",
          "label": "Ouço histórias ou audiolivros"
        },
        {
          "id": "releio",
          "label": "Releio partes"
        },
        {
          "id": "converso",
          "label": "Converso sobre histórias"
        },
        {
          "id": "comentarios",
          "label": "Acompanho comentários"
        },
        {
          "id": "conto",
          "label": "Conto histórias"
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RLI-002",
      "theme_id": "livros",
      "scope": "reference",
      "order": 420,
      "stage": "entry",
      "type": "single",
      "prompt": "O que você quer registrar agora?",
      "required": false,
      "when": null,
      "memory_target": "reference.kind",
      "authoring_use": "Escolher a unidade conhecida desta rodada, sem exigir uma obra inteira.",
      "options": [
        {
          "id": "obra",
          "label": "Um livro ou uma história"
        },
        {
          "id": "autor",
          "label": "Um autor"
        },
        {
          "id": "personagem",
          "label": "Uma personagem"
        },
        {
          "id": "passagem",
          "label": "Uma passagem"
        },
        {
          "id": "ideia",
          "label": "Uma ideia presente numa obra"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RLI-003",
      "theme_id": "livros",
      "scope": "reference",
      "order": 430,
      "stage": "familiarity",
      "type": "multi",
      "prompt": "O que você lembra dessa referência?",
      "required": false,
      "when": null,
      "memory_target": "reference.books.recalled_aspects",
      "authoring_use": "Separar enredo, personagem, linguagem e ideias de reconhecimento nominal.",
      "options": [
        {
          "id": "acontecimento",
          "label": "Um acontecimento"
        },
        {
          "id": "personagens",
          "label": "Personagens"
        },
        {
          "id": "linguagem",
          "label": "O jeito de escrever ou contar"
        },
        {
          "id": "ideia",
          "label": "Uma ideia"
        },
        {
          "id": "relacao",
          "label": "Uma relação entre personagens"
        },
        {
          "id": "estrutura",
          "label": "Como a história é organizada"
        },
        {
          "id": "nome",
          "label": "Só o nome",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RLI-004",
      "theme_id": "livros",
      "scope": "reference",
      "order": 440,
      "stage": "detail",
      "type": "short_text",
      "prompt": "Que acontecimento você associa a essa referência?",
      "required": false,
      "when": {
        "question_id": "RLI-003",
        "operator": "includes",
        "value": "acontecimento"
      },
      "memory_target": "reference.books.remembered_event",
      "authoring_use": "Obter uma situação delimitada que possa ser verificada na fonte antes de virar exemplo."
    },
    {
      "id": "RLI-005",
      "theme_id": "livros",
      "scope": "reference",
      "order": 450,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Que relação entre personagens você lembra?",
      "required": false,
      "when": {
        "question_id": "RLI-003",
        "operator": "includes",
        "value": "relacao"
      },
      "memory_target": "reference.books.character_relation",
      "authoring_use": "Recolher uma relação conhecida sem inventar enredo ou exigir nomes exatos.",
      "hint": "Pode descrever as personagens se não lembrar os nomes."
    },
    {
      "id": "RLI-006",
      "theme_id": "livros",
      "scope": "reference",
      "order": 460,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Que escolha de uma personagem você consegue contar?",
      "required": false,
      "when": {
        "question_id": "RLI-003",
        "operator": "includes",
        "value": "personagens"
      },
      "memory_target": "reference.books.character_choice",
      "authoring_use": "Obter decisão e situação familiares para contrastes, sem supor concordância com a personagem."
    },
    {
      "id": "RLI-007",
      "theme_id": "livros",
      "scope": "reference",
      "order": 470,
      "stage": "relation",
      "type": "multi",
      "prompt": "O que você percebe na organização dessa história?",
      "required": false,
      "when": {
        "question_id": "RLI-003",
        "operator": "includes",
        "value": "estrutura"
      },
      "memory_target": "reference.books.structure",
      "authoring_use": "Identificar relações de ordem, partes e pontos de vista que a pessoa reconhece.",
      "options": [
        {
          "id": "ordem",
          "label": "A ordem dos acontecimentos"
        },
        {
          "id": "voltas",
          "label": "Voltas a acontecimentos anteriores"
        },
        {
          "id": "vozes",
          "label": "Vozes ou pontos de vista diferentes"
        },
        {
          "id": "repeticoes",
          "label": "Ideias ou cenas que reaparecem"
        },
        {
          "id": "partes",
          "label": "Divisão em partes"
        },
        {
          "id": "nada",
          "label": "Nenhuma dessas coisas",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RLI-008",
      "theme_id": "livros",
      "scope": "reference",
      "order": 480,
      "stage": "detail",
      "type": "short_text",
      "prompt": "Que ideia ligada a essa referência você lembra com suas palavras?",
      "required": false,
      "when": {
        "question_id": "RLI-003",
        "operator": "includes",
        "value": "ideia"
      },
      "memory_target": "reference.books.idea_self_report",
      "authoring_use": "Distinguir interpretação pessoal e texto da obra; preservar formulação original."
    },
    {
      "id": "RLI-009",
      "theme_id": "livros",
      "scope": "reference",
      "order": 490,
      "stage": "relation",
      "type": "multi",
      "prompt": "Quando volta a essa obra, como encontra o que procura?",
      "required": false,
      "when": {
        "question_id": "RLI-002",
        "operator": "equals",
        "value": "obra"
      },
      "memory_target": "reference.books.retrieval",
      "authoring_use": "Apoiar exemplos de índice, busca, sequência e marcação a partir de práticas declaradas.",
      "options": [
        {
          "id": "indice",
          "label": "Pelo índice ou capítulos"
        },
        {
          "id": "marcacao",
          "label": "Por marcações"
        },
        {
          "id": "palavra",
          "label": "Por palavras que procuro"
        },
        {
          "id": "pagina",
          "label": "Por uma página de que lembro"
        },
        {
          "id": "releitura",
          "label": "Relendo até encontrar"
        },
        {
          "id": "nao_volto",
          "label": "Não costumo voltar à obra",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RLI-010",
      "theme_id": "livros",
      "scope": "reference",
      "order": 500,
      "stage": "meaning",
      "type": "long_text",
      "prompt": "Se quiser, explique o que essa passagem ou ideia significa para você.",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RLI-002",
            "operator": "equals",
            "value": "passagem"
          },
          {
            "question_id": "RLI-002",
            "operator": "equals",
            "value": "ideia"
          }
        ]
      },
      "memory_target": "reference.books.voluntary_interpretation",
      "authoring_use": "Conservar a interpretação singular, sem corrigi-la como resposta de prova ou tratá-la como fato da obra."
    },
    {
      "id": "RFI-001",
      "theme_id": "filmes",
      "scope": "theme",
      "order": 510,
      "stage": "entry",
      "type": "multi",
      "prompt": "Como você costuma acompanhar filmes e séries?",
      "required": false,
      "when": null,
      "memory_target": "theme.filmes.contact",
      "authoring_use": "Selecionar ramos segundo práticas declaradas, sem presumir que assistir trechos equivale a conhecer toda a obra.",
      "options": [
        {
          "id": "inteiro",
          "label": "Assisto a filmes ou episódios inteiros"
        },
        {
          "id": "trechos",
          "label": "Vejo trechos"
        },
        {
          "id": "revejo",
          "label": "Revejo cenas"
        },
        {
          "id": "converso",
          "label": "Converso sobre o que assisti"
        },
        {
          "id": "comentarios",
          "label": "Acompanho comentários"
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RFI-002",
      "theme_id": "filmes",
      "scope": "reference",
      "order": 520,
      "stage": "entry",
      "type": "single",
      "prompt": "O que você quer registrar agora?",
      "required": false,
      "when": null,
      "memory_target": "reference.kind",
      "authoring_use": "Permitir começar por uma cena ou personagem sem exigir resumo da obra inteira.",
      "options": [
        {
          "id": "filme",
          "label": "Um filme"
        },
        {
          "id": "serie",
          "label": "Uma série"
        },
        {
          "id": "personagem",
          "label": "Uma personagem"
        },
        {
          "id": "cena",
          "label": "Uma cena"
        },
        {
          "id": "episodio",
          "label": "Um episódio"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RFI-003",
      "theme_id": "filmes",
      "scope": "reference",
      "order": 530,
      "stage": "familiarity",
      "type": "multi",
      "prompt": "O que você reconhece nessa referência?",
      "required": false,
      "when": null,
      "memory_target": "reference.film.recalled_aspects",
      "authoring_use": "Distinguir aspectos efetivamente lembrados antes de criar exemplos.",
      "options": [
        {
          "id": "cena",
          "label": "Uma cena"
        },
        {
          "id": "escolha",
          "label": "Uma escolha de personagem"
        },
        {
          "id": "relacao",
          "label": "Uma relação entre personagens"
        },
        {
          "id": "lugar",
          "label": "Um lugar da história"
        },
        {
          "id": "sequencia",
          "label": "A sequência dos acontecimentos"
        },
        {
          "id": "som",
          "label": "Uma música ou som"
        },
        {
          "id": "nome",
          "label": "Só o nome",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RFI-004",
      "theme_id": "filmes",
      "scope": "reference",
      "order": 540,
      "stage": "detail",
      "type": "short_text",
      "prompt": "Qual cena vem à sua memória?",
      "required": false,
      "when": {
        "question_id": "RFI-003",
        "operator": "includes",
        "value": "cena"
      },
      "memory_target": "reference.film.scene",
      "authoring_use": "Recolher uma cena específica sem completar detalhes por inferência."
    },
    {
      "id": "RFI-005",
      "theme_id": "filmes",
      "scope": "reference",
      "order": 550,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Qual escolha de uma personagem você lembra?",
      "required": false,
      "when": {
        "question_id": "RFI-003",
        "operator": "includes",
        "value": "escolha"
      },
      "memory_target": "reference.film.choice",
      "authoring_use": "Registrar uma escolha conhecida para examinar relações entre ação e condição."
    },
    {
      "id": "RFI-006",
      "theme_id": "filmes",
      "scope": "reference",
      "order": 560,
      "stage": "relation",
      "type": "short_text",
      "prompt": "O que acontece depois dessa escolha?",
      "required": false,
      "when": {
        "question_id": "RFI-005",
        "operator": "answered"
      },
      "memory_target": "reference.film.remembered_consequence",
      "authoring_use": "Recolher a consequência lembrada, distinguindo sequência de causalidade que deverá ser verificada."
    },
    {
      "id": "RFI-007",
      "theme_id": "filmes",
      "scope": "reference",
      "order": 570,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Que relação entre personagens é fácil de reconhecer para você?",
      "required": false,
      "when": {
        "question_id": "RFI-003",
        "operator": "includes",
        "value": "relacao"
      },
      "memory_target": "reference.film.relationship",
      "authoring_use": "Obter um vínculo concreto sem presumir identidade com personagem ou adesão a valores."
    },
    {
      "id": "RFI-008",
      "theme_id": "filmes",
      "scope": "reference",
      "order": 580,
      "stage": "detail",
      "type": "short_text",
      "prompt": "Que detalhe do lugar da história você lembra?",
      "required": false,
      "when": {
        "question_id": "RFI-003",
        "operator": "includes",
        "value": "lugar"
      },
      "memory_target": "reference.film.setting_detail",
      "authoring_use": "Identificar elemento espacial familiar sem exigir nomenclatura ou memória completa."
    },
    {
      "id": "RFI-009",
      "theme_id": "filmes",
      "scope": "reference",
      "order": 590,
      "stage": "relation",
      "type": "single",
      "prompt": "A história mostra acontecimentos fora da ordem em que ocorreram?",
      "required": false,
      "when": {
        "question_id": "RFI-003",
        "operator": "includes",
        "value": "sequencia"
      },
      "memory_target": "reference.film.chronology_self_report",
      "authoring_use": "Descobrir se a distinção entre ordem de apresentação e de acontecimentos é familiar.",
      "options": [
        {
          "id": "sim",
          "label": "Sim"
        },
        {
          "id": "nao",
          "label": "Não"
        },
        {
          "id": "nao_lembro",
          "label": "Não lembro"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RFI-010",
      "theme_id": "filmes",
      "scope": "reference",
      "order": 600,
      "stage": "meaning",
      "type": "long_text",
      "prompt": "Se quiser, conte o que essa cena faz você pensar.",
      "required": false,
      "when": {
        "question_id": "RFI-004",
        "operator": "answered"
      },
      "memory_target": "reference.film.voluntary_interpretation",
      "authoring_use": "Preservar interpretação pessoal sem induzir identificação emocional ou diagnosticar crenças."
    },
    {
      "id": "RFI-011",
      "theme_id": "filmes",
      "scope": "reference",
      "order": 610,
      "stage": "relation",
      "type": "multi",
      "prompt": "Como você encontra um episódio ou uma cena que quer rever?",
      "required": false,
      "when": {
        "question_id": "RFI-001",
        "operator": "includes",
        "value": "revejo"
      },
      "memory_target": "reference.film.retrieval",
      "authoring_use": "Apoiar relações de busca, classificação e organização em uma atividade conhecida.",
      "options": [
        {
          "id": "nome",
          "label": "Pelo nome"
        },
        {
          "id": "temporada",
          "label": "Pela temporada e pelo episódio"
        },
        {
          "id": "descricao",
          "label": "Pela descrição do que acontece"
        },
        {
          "id": "imagem",
          "label": "Por uma imagem que reconheço"
        },
        {
          "id": "busca",
          "label": "Fazendo uma busca"
        },
        {
          "id": "nao_procuro",
          "label": "Não costumo procurar de novo",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RJO-001",
      "theme_id": "jogos",
      "scope": "theme",
      "order": 620,
      "stage": "entry",
      "type": "multi",
      "prompt": "Como os jogos fazem parte da sua vida?",
      "required": false,
      "when": null,
      "memory_target": "theme.jogos.contact",
      "authoring_use": "Permitir jogos digitais, de mesa e brincadeiras sem hierarquia de repertório.",
      "options": [
        {
          "id": "jogo",
          "label": "Jogo"
        },
        {
          "id": "assisto",
          "label": "Assisto a outras pessoas jogarem"
        },
        {
          "id": "ensino",
          "label": "Ensino regras"
        },
        {
          "id": "estrategias",
          "label": "Converso sobre estratégias"
        },
        {
          "id": "crio",
          "label": "Invento ou adapto jogos"
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RJO-002",
      "theme_id": "jogos",
      "scope": "reference",
      "order": 630,
      "stage": "entry",
      "type": "single",
      "prompt": "O que você quer registrar agora?",
      "required": false,
      "when": null,
      "memory_target": "reference.kind",
      "authoring_use": "Selecionar uma referência manejável nesta rodada.",
      "options": [
        {
          "id": "jogo",
          "label": "Um jogo"
        },
        {
          "id": "partida",
          "label": "Uma partida"
        },
        {
          "id": "regra",
          "label": "Uma regra"
        },
        {
          "id": "fase",
          "label": "Uma fase ou desafio"
        },
        {
          "id": "personagem",
          "label": "Uma personagem"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RJO-003",
      "theme_id": "jogos",
      "scope": "reference",
      "order": 640,
      "stage": "familiarity",
      "type": "multi",
      "prompt": "Quais partes desse jogo você conhece?",
      "required": false,
      "when": null,
      "memory_target": "reference.game.known_parts",
      "authoring_use": "Não supor domínio das regras a partir do nome ou do gosto.",
      "options": [
        {
          "id": "objetivo",
          "label": "O objetivo"
        },
        {
          "id": "regras",
          "label": "Algumas regras"
        },
        {
          "id": "ordem",
          "label": "A ordem de jogadas"
        },
        {
          "id": "recursos",
          "label": "Recursos ou peças"
        },
        {
          "id": "estrategias",
          "label": "Algumas estratégias"
        },
        {
          "id": "pontos",
          "label": "Como se acompanha o resultado"
        },
        {
          "id": "nome",
          "label": "Só o nome",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RJO-004",
      "theme_id": "jogos",
      "scope": "reference",
      "order": 650,
      "stage": "detail",
      "type": "short_text",
      "prompt": "O que indica que a pessoa venceu ou progrediu nesse jogo?",
      "required": false,
      "when": {
        "question_id": "RJO-003",
        "operator": "includes",
        "value": "objetivo"
      },
      "memory_target": "reference.game.goal",
      "authoring_use": "Obter critério familiar de resultado; aceitar jogos sem vitória definida."
    },
    {
      "id": "RJO-005",
      "theme_id": "jogos",
      "scope": "reference",
      "order": 660,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Qual regra desse jogo você consegue explicar?",
      "required": false,
      "when": {
        "question_id": "RJO-003",
        "operator": "includes",
        "value": "regras"
      },
      "memory_target": "reference.game.rule",
      "authoring_use": "Obter condição ou operação conhecida sem transformar a entrevista em prova."
    },
    {
      "id": "RJO-006",
      "theme_id": "jogos",
      "scope": "reference",
      "order": 670,
      "stage": "relation",
      "type": "single",
      "prompt": "Como é a ordem das jogadas?",
      "required": false,
      "when": {
        "question_id": "RJO-003",
        "operator": "includes",
        "value": "ordem"
      },
      "memory_target": "reference.game.turn_order",
      "authoring_use": "Identificar sequência conhecida antes de associá-la a conceitos de computação.",
      "options": [
        {
          "id": "fixa",
          "label": "As jogadas seguem uma ordem definida"
        },
        {
          "id": "parcial",
          "label": "Algumas jogadas têm ordem e outras podem variar"
        },
        {
          "id": "livre",
          "label": "Não há ordem definida"
        },
        {
          "id": "nao_lembro",
          "label": "Não lembro"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RJO-007",
      "theme_id": "jogos",
      "scope": "reference",
      "order": 680,
      "stage": "relation",
      "type": "single",
      "prompt": "Há alguma ação que só pode acontecer em uma condição específica?",
      "required": false,
      "when": {
        "question_id": "RJO-003",
        "operator": "includes",
        "value": "regras"
      },
      "memory_target": "reference.game.conditional_action_present",
      "authoring_use": "Selecionar um exemplo de condição somente se o jogador o reconhece.",
      "options": [
        {
          "id": "sim",
          "label": "Sim"
        },
        {
          "id": "nao",
          "label": "Não"
        },
        {
          "id": "nao_lembro",
          "label": "Não lembro"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RJO-008",
      "theme_id": "jogos",
      "scope": "reference",
      "order": 690,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Qual ação depende de qual condição?",
      "required": false,
      "when": {
        "question_id": "RJO-007",
        "operator": "equals",
        "value": "sim"
      },
      "memory_target": "reference.game.conditional_relation",
      "authoring_use": "Recolher uma relação condicional concreta para autoria posterior verificar."
    },
    {
      "id": "RJO-009",
      "theme_id": "jogos",
      "scope": "reference",
      "order": 700,
      "stage": "detail",
      "type": "short_text",
      "prompt": "Qual recurso ou peça é fácil de reconhecer nesse jogo?",
      "required": false,
      "when": {
        "question_id": "RJO-003",
        "operator": "includes",
        "value": "recursos"
      },
      "memory_target": "reference.game.resource",
      "authoring_use": "Obter elemento concreto conhecido; não inventar atributos ou quantidades."
    },
    {
      "id": "RJO-010",
      "theme_id": "jogos",
      "scope": "reference",
      "order": 710,
      "stage": "relation",
      "type": "multi",
      "prompt": "O que você considera ao escolher uma jogada?",
      "required": false,
      "when": {
        "question_id": "RJO-003",
        "operator": "includes",
        "value": "estrategias"
      },
      "memory_target": "reference.game.decision_factors",
      "authoring_use": "Recolher critérios de decisão conhecidos sem classificar inteligência ou estilo mental.",
      "options": [
        {
          "id": "situacao",
          "label": "A situação atual"
        },
        {
          "id": "recursos",
          "label": "Os recursos disponíveis"
        },
        {
          "id": "outra_pessoa",
          "label": "O que outra pessoa fez"
        },
        {
          "id": "objetivo",
          "label": "O objetivo que busco"
        },
        {
          "id": "experiencia",
          "label": "O que funcionou em outras partidas"
        },
        {
          "id": "sem_plano",
          "label": "Costumo escolher sem um plano definido",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RJO-011",
      "theme_id": "jogos",
      "scope": "reference",
      "order": 720,
      "stage": "relation",
      "type": "multi",
      "prompt": "Que formas de participar você conhece nesse jogo?",
      "required": false,
      "when": null,
      "memory_target": "reference.game.participation",
      "authoring_use": "Registrar relações de colaboração, oposição e independência sem pressupor uma única modalidade.",
      "options": [
        {
          "id": "sozinho",
          "label": "Jogar sem outros participantes"
        },
        {
          "id": "cooperar",
          "label": "Cooperar com outros"
        },
        {
          "id": "competir",
          "label": "Disputar com outros"
        },
        {
          "id": "alternar",
          "label": "Alternar funções ou papéis"
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RJO-012",
      "theme_id": "jogos",
      "scope": "reference",
      "order": 730,
      "stage": "detail",
      "type": "long_text",
      "prompt": "Se quiser, conte uma jogada que ajuda a entender esse jogo.",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RJO-003",
            "operator": "includes",
            "value": "regras"
          },
          {
            "question_id": "RJO-003",
            "operator": "includes",
            "value": "estrategias"
          }
        ]
      },
      "memory_target": "reference.game.voluntary_example",
      "authoring_use": "Guardar uma situação familiar e suficiente sem pedir relato de uma partida inteira."
    },
    {
      "id": "RID-001",
      "theme_id": "ideias",
      "scope": "theme",
      "order": 740,
      "stage": "entry",
      "type": "multi",
      "prompt": "Como você costuma ter contato com ideias ou tradições?",
      "required": false,
      "when": null,
      "memory_target": "theme.ideias.contact",
      "authoring_use": "Escolher ramos de contato; nenhum contato implica crença, adesão ou identidade religiosa.",
      "options": [
        {
          "id": "leio",
          "label": "Lendo"
        },
        {
          "id": "ouco",
          "label": "Ouvindo explicações"
        },
        {
          "id": "converso",
          "label": "Conversando"
        },
        {
          "id": "comparo",
          "label": "Comparando pontos de vista"
        },
        {
          "id": "observo",
          "label": "Observando práticas ou costumes"
        },
        {
          "id": "pergunto",
          "label": "Partindo de uma pergunta minha"
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RID-002",
      "theme_id": "ideias",
      "scope": "reference",
      "order": 750,
      "stage": "entry",
      "type": "single",
      "prompt": "O que você quer registrar agora?",
      "required": false,
      "when": null,
      "memory_target": "reference.kind",
      "authoring_use": "Selecionar uma referência intelectual conhecida sem classificar a pessoa por escola ou crença.",
      "options": [
        {
          "id": "ideia",
          "label": "Uma ideia"
        },
        {
          "id": "autor",
          "label": "Um autor"
        },
        {
          "id": "texto",
          "label": "Um texto"
        },
        {
          "id": "tradicao",
          "label": "Uma tradição ou costume"
        },
        {
          "id": "pergunta",
          "label": "Uma pergunta"
        },
        {
          "id": "termo",
          "label": "Uma palavra ou conceito"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RID-003",
      "theme_id": "ideias",
      "scope": "reference",
      "order": 760,
      "stage": "familiarity",
      "type": "multi",
      "prompt": "O que você lembra dessa referência?",
      "required": false,
      "when": null,
      "memory_target": "reference.ideas.recalled_aspects",
      "authoring_use": "Distinguir familiaridade nominal, argumento, exemplo e interpretação.",
      "options": [
        {
          "id": "explicacao",
          "label": "Uma explicação"
        },
        {
          "id": "exemplo",
          "label": "Um exemplo"
        },
        {
          "id": "argumento",
          "label": "Uma razão ou argumento"
        },
        {
          "id": "duvida",
          "label": "Uma dúvida"
        },
        {
          "id": "palavras",
          "label": "Algumas palavras usadas"
        },
        {
          "id": "pratica",
          "label": "Uma prática ou costume"
        },
        {
          "id": "nome",
          "label": "Só o nome",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RID-004",
      "theme_id": "ideias",
      "scope": "reference",
      "order": 770,
      "stage": "detail",
      "type": "short_text",
      "prompt": "Como você explicaria essa ideia com suas palavras?",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RID-002",
            "operator": "equals",
            "value": "ideia"
          },
          {
            "question_id": "RID-002",
            "operator": "equals",
            "value": "termo"
          }
        ]
      },
      "memory_target": "reference.ideas.own_explanation",
      "authoring_use": "Conservar a expressão original sem avaliar gramática ou assumir interpretação correta da fonte."
    },
    {
      "id": "RID-005",
      "theme_id": "ideias",
      "scope": "reference",
      "order": 780,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Que razão ou argumento você associa a essa referência?",
      "required": false,
      "when": {
        "question_id": "RID-003",
        "operator": "includes",
        "value": "argumento"
      },
      "memory_target": "reference.ideas.argument_self_report",
      "authoring_use": "Recolher uma relação de justificativa para verificar e desenvolver conceitualmente depois."
    },
    {
      "id": "RID-006",
      "theme_id": "ideias",
      "scope": "reference",
      "order": 790,
      "stage": "detail",
      "type": "short_text",
      "prompt": "Qual exemplo dessa ideia você lembra?",
      "required": false,
      "when": {
        "question_id": "RID-003",
        "operator": "includes",
        "value": "exemplo"
      },
      "memory_target": "reference.ideas.known_example",
      "authoring_use": "Obter situação concreta sem completar lacunas com episódios inventados."
    },
    {
      "id": "RID-007",
      "theme_id": "ideias",
      "scope": "reference",
      "order": 800,
      "stage": "meaning",
      "type": "short_text",
      "prompt": "Que dúvida você mantém sobre essa referência?",
      "required": false,
      "when": {
        "question_id": "RID-003",
        "operator": "includes",
        "value": "duvida"
      },
      "memory_target": "reference.ideas.declared_question",
      "authoring_use": "Reconhecer limites e perguntas próprias sem inferir desconhecimento de todo o tema."
    },
    {
      "id": "RID-008",
      "theme_id": "ideias",
      "scope": "reference",
      "order": 810,
      "stage": "meaning",
      "type": "multi",
      "prompt": "O que chama sua atenção nessa referência?",
      "required": false,
      "when": null,
      "memory_target": "reference.ideas.interest_reasons",
      "authoring_use": "Permitir interesse por concordância, discordância ou curiosidade; não presumir adesão.",
      "options": [
        {
          "id": "explica",
          "label": "Ajuda a explicar algo"
        },
        {
          "id": "questiona",
          "label": "Faz uma pergunta que me interessa"
        },
        {
          "id": "concordo",
          "label": "Há algo com que concordo"
        },
        {
          "id": "discordo",
          "label": "Há algo de que discordo"
        },
        {
          "id": "comparacao",
          "label": "Permite comparar ideias"
        },
        {
          "id": "linguagem",
          "label": "A maneira como é expressa"
        },
        {
          "id": "contexto",
          "label": "Seu contexto histórico ou cultural"
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RID-009",
      "theme_id": "ideias",
      "scope": "reference",
      "order": 820,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Há uma diferença entre palavras dessa referência que você consegue explicar?",
      "required": false,
      "when": {
        "question_id": "RID-003",
        "operator": "includes",
        "value": "palavras"
      },
      "memory_target": "reference.ideas.known_distinction",
      "authoring_use": "Obter contraste conceitual já articulado, sem exigir terminologia acadêmica."
    },
    {
      "id": "RID-010",
      "theme_id": "ideias",
      "scope": "reference",
      "order": 830,
      "stage": "detail",
      "type": "multi",
      "prompt": "Onde você conheceu essa referência?",
      "required": false,
      "when": null,
      "memory_target": "reference.ideas.contact_sources",
      "authoring_use": "Distinguir fontes de contato sem exigir filiação, instituição ou identidade de outra pessoa.",
      "options": [
        {
          "id": "obra",
          "label": "Numa obra ou texto"
        },
        {
          "id": "aula",
          "label": "Numa aula ou curso"
        },
        {
          "id": "conversa",
          "label": "Numa conversa"
        },
        {
          "id": "video_audio",
          "label": "Num vídeo ou áudio"
        },
        {
          "id": "pratica",
          "label": "Numa prática ou costume"
        },
        {
          "id": "nao_lembro",
          "label": "Não lembro",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RID-011",
      "theme_id": "ideias",
      "scope": "reference",
      "order": 840,
      "stage": "meaning",
      "type": "long_text",
      "prompt": "Se quiser, conte em que situação essa ideia lhe vem à cabeça.",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RID-002",
            "operator": "equals",
            "value": "ideia"
          },
          {
            "question_id": "RID-002",
            "operator": "equals",
            "value": "pergunta"
          }
        ]
      },
      "memory_target": "reference.ideas.voluntary_life_connection",
      "authoring_use": "Guardar associação espontânea entre ideia e vida, sem exigir intimidade nem atribuir crença."
    },
    {
      "id": "RAT-001",
      "theme_id": "atividades",
      "scope": "theme",
      "order": 850,
      "stage": "entry",
      "type": "multi",
      "prompt": "Que atividades você conhece por fazer ou acompanhar?",
      "required": false,
      "when": null,
      "memory_target": "theme.atividades.contact",
      "authoring_use": "Apoiar a recordação por práticas; emprego formal e cargo não são necessários.",
      "options": [
        {
          "id": "organizar",
          "label": "Organizar coisas ou informações"
        },
        {
          "id": "atender",
          "label": "Atender ou orientar pessoas"
        },
        {
          "id": "comparar",
          "label": "Comparar informações"
        },
        {
          "id": "produzir",
          "label": "Produzir textos, imagens ou objetos"
        },
        {
          "id": "contas",
          "label": "Lidar com contas ou medidas"
        },
        {
          "id": "procedimentos",
          "label": "Seguir procedimentos"
        },
        {
          "id": "projetos",
          "label": "Participar de projetos"
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RAT-002",
      "theme_id": "atividades",
      "scope": "reference",
      "order": 860,
      "stage": "entry",
      "type": "single",
      "prompt": "O que você quer registrar agora?",
      "required": false,
      "when": null,
      "memory_target": "reference.kind",
      "authoring_use": "Selecionar uma atividade ou recurso delimitado, sem solicitar documentação de trabalho.",
      "options": [
        {
          "id": "atividade",
          "label": "Uma atividade"
        },
        {
          "id": "ferramenta",
          "label": "Uma ferramenta ou aplicativo"
        },
        {
          "id": "procedimento",
          "label": "Um procedimento"
        },
        {
          "id": "objeto",
          "label": "Um objeto que utiliza"
        },
        {
          "id": "projeto",
          "label": "Um projeto"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RAT-003",
      "theme_id": "atividades",
      "scope": "reference",
      "order": 870,
      "stage": "detail",
      "type": "short_text",
      "prompt": "O que você procura conseguir com essa atividade?",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "atividade"
          },
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "procedimento"
          },
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "projeto"
          }
        ]
      },
      "memory_target": "reference.activity.goal",
      "authoring_use": "Conhecer a finalidade da prática declarada antes de criar exemplos sobre operações."
    },
    {
      "id": "RAT-004",
      "theme_id": "atividades",
      "scope": "reference",
      "order": 880,
      "stage": "familiarity",
      "type": "multi",
      "prompt": "O que você costuma consultar para fazer essa atividade?",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "atividade"
          },
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "procedimento"
          },
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "projeto"
          }
        ]
      },
      "memory_target": "reference.activity.inputs",
      "authoring_use": "Recolher tipos de informação conhecidos sem pedir documentos, valores ou dados de terceiros.",
      "options": [
        {
          "id": "lista",
          "label": "Uma lista"
        },
        {
          "id": "mensagem",
          "label": "Uma mensagem"
        },
        {
          "id": "orientacao",
          "label": "Uma orientação"
        },
        {
          "id": "valores",
          "label": "Valores ou medidas"
        },
        {
          "id": "agenda",
          "label": "Uma agenda ou calendário"
        },
        {
          "id": "modelo",
          "label": "Um exemplo ou modelo"
        },
        {
          "id": "memoria",
          "label": "O que lembro"
        },
        {
          "id": "nada",
          "label": "Não costumo consultar nada",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RAT-005",
      "theme_id": "atividades",
      "scope": "reference",
      "order": 890,
      "stage": "relation",
      "type": "single",
      "prompt": "Como é a ordem das etapas dessa atividade?",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "atividade"
          },
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "procedimento"
          }
        ]
      },
      "memory_target": "reference.activity.order",
      "authoring_use": "Distinguir rotina rígida, parcial e variável, sem impor uma sequência inexistente.",
      "options": [
        {
          "id": "fixa",
          "label": "As etapas seguem a mesma ordem"
        },
        {
          "id": "parcial",
          "label": "Algumas etapas têm ordem e outras podem variar"
        },
        {
          "id": "variavel",
          "label": "Não há uma ordem definida"
        },
        {
          "id": "nao_sei",
          "label": "Não sei dizer"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RAT-006",
      "theme_id": "atividades",
      "scope": "reference",
      "order": 900,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Qual etapa você costuma fazer primeiro?",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RAT-005",
            "operator": "equals",
            "value": "fixa"
          },
          {
            "question_id": "RAT-005",
            "operator": "equals",
            "value": "parcial"
          }
        ]
      },
      "memory_target": "reference.activity.first_step",
      "authoring_use": "Obter um ponto de entrada concreto para uma sequência familiar."
    },
    {
      "id": "RAT-007",
      "theme_id": "atividades",
      "scope": "reference",
      "order": 910,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Qual etapa depende de outra para começar, se houver?",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RAT-005",
            "operator": "equals",
            "value": "fixa"
          },
          {
            "question_id": "RAT-005",
            "operator": "equals",
            "value": "parcial"
          }
        ]
      },
      "memory_target": "reference.activity.dependency",
      "authoring_use": "Recolher dependência declarada, sem completar um processo inteiro por inferência."
    },
    {
      "id": "RAT-008",
      "theme_id": "atividades",
      "scope": "reference",
      "order": 920,
      "stage": "relation",
      "type": "multi",
      "prompt": "O que você costuma conferir nessa atividade?",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "atividade"
          },
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "procedimento"
          },
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "projeto"
          }
        ]
      },
      "memory_target": "reference.activity.checks",
      "authoring_use": "Aproveitar relações de comparação e verificação em material conhecido sem exigir dados reais de trabalho.",
      "options": [
        {
          "id": "itens",
          "label": "Se todos os itens estão presentes"
        },
        {
          "id": "valores",
          "label": "Se os valores conferem"
        },
        {
          "id": "ordem",
          "label": "Se as etapas foram seguidas"
        },
        {
          "id": "regras",
          "label": "Se uma regra foi atendida"
        },
        {
          "id": "resultado",
          "label": "Se o resultado ficou como esperado"
        },
        {
          "id": "origem",
          "label": "De onde veio a informação"
        },
        {
          "id": "nao_confiro",
          "label": "Não costumo fazer uma conferência",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RAT-009",
      "theme_id": "atividades",
      "scope": "reference",
      "order": 930,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Qual decisão você costuma precisar tomar nessa atividade?",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "atividade"
          },
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "procedimento"
          },
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "projeto"
          }
        ]
      },
      "memory_target": "reference.activity.decision",
      "authoring_use": "Obter uma decisão concreta, sem extrair informação confidencial ou atribuir habilidade geral."
    },
    {
      "id": "RAT-010",
      "theme_id": "atividades",
      "scope": "reference",
      "order": 940,
      "stage": "relation",
      "type": "multi",
      "prompt": "Como você costuma organizar as informações dessa atividade?",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "atividade"
          },
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "procedimento"
          },
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "projeto"
          }
        ]
      },
      "memory_target": "reference.activity.organization",
      "authoring_use": "Recolher práticas de agrupar, ordenar, nomear e guardar sem presumir terminologia técnica.",
      "options": [
        {
          "id": "agrupar",
          "label": "Reúno coisas do mesmo tipo"
        },
        {
          "id": "ordenar",
          "label": "Coloco em uma ordem"
        },
        {
          "id": "nomear",
          "label": "Dou nomes que reconheço"
        },
        {
          "id": "anotar",
          "label": "Faço anotações"
        },
        {
          "id": "guardar",
          "label": "Guardo em lugares ou pastas"
        },
        {
          "id": "nao_organizo",
          "label": "Não costumo organizar essas informações",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RAT-011",
      "theme_id": "atividades",
      "scope": "reference",
      "order": 950,
      "stage": "detail",
      "type": "short_text",
      "prompt": "Qual uso dessa ferramenta você conhece melhor?",
      "required": false,
      "when": {
        "question_id": "RAT-002",
        "operator": "equals",
        "value": "ferramenta"
      },
      "memory_target": "reference.activity.tool_use",
      "authoring_use": "Distinguir função realmente conhecida e simples reconhecimento do produto."
    },
    {
      "id": "RAT-012",
      "theme_id": "atividades",
      "scope": "reference",
      "order": 960,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Como você percebe que uma parte da atividade precisa ser refeita?",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "atividade"
          },
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "procedimento"
          },
          {
            "question_id": "RAT-002",
            "operator": "equals",
            "value": "projeto"
          }
        ]
      },
      "memory_target": "reference.activity.rework_signal",
      "authoring_use": "Obter critério concreto de verificação sem pedir confissão de erro ou avaliação profissional."
    },
    {
      "id": "RLU-001",
      "theme_id": "lugares",
      "scope": "reference",
      "order": 970,
      "stage": "entry",
      "type": "single",
      "prompt": "Que tipo de lugar você quer registrar agora?",
      "required": false,
      "when": null,
      "memory_target": "reference.kind",
      "authoring_use": "Delimitar a referência espacial sem exigir endereço ou geolocalização.",
      "options": [
        {
          "id": "cidade",
          "label": "Uma cidade ou bairro"
        },
        {
          "id": "espaco",
          "label": "Um espaço de convivência"
        },
        {
          "id": "comercio",
          "label": "Um comércio ou restaurante"
        },
        {
          "id": "estudo_trabalho",
          "label": "Um lugar de estudo ou trabalho"
        },
        {
          "id": "passeio",
          "label": "Um lugar de passeio"
        },
        {
          "id": "outro",
          "label": "Um lugar de outro tipo"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RLU-009",
      "theme_id": "lugares",
      "scope": "reference",
      "order": 980,
      "stage": "meaning",
      "type": "single",
      "prompt": "Você conhece esse lugar de visitas presenciais?",
      "required": false,
      "when": null,
      "memory_target": "reference.place.contact_mode",
      "authoring_use": "Não transformar conhecimento por imagens, textos ou relatos em experiência vivida.",
      "options": [
        {
          "id": "sim",
          "label": "Sim"
        },
        {
          "id": "nao",
          "label": "Não"
        },
        {
          "id": "nao_lembro",
          "label": "Não lembro"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RLU-002",
      "theme_id": "lugares",
      "scope": "reference",
      "order": 990,
      "stage": "familiarity",
      "type": "multi",
      "prompt": "O que torna esse lugar fácil de reconhecer para você?",
      "required": false,
      "when": null,
      "memory_target": "reference.place.recognition",
      "authoring_use": "Identificar pistas espaciais ou práticas conhecidas sem rastrear rotina.",
      "options": [
        {
          "id": "paisagem",
          "label": "A paisagem"
        },
        {
          "id": "organizacao",
          "label": "A organização do espaço"
        },
        {
          "id": "caminho",
          "label": "Um caminho"
        },
        {
          "id": "som",
          "label": "Um som"
        },
        {
          "id": "cheiro",
          "label": "Um cheiro"
        },
        {
          "id": "atividade",
          "label": "O que se faz lá"
        },
        {
          "id": "ponto",
          "label": "Um ponto de referência"
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RLU-003",
      "theme_id": "lugares",
      "scope": "reference",
      "order": 1000,
      "stage": "meaning",
      "type": "multi",
      "prompt": "Que situações você associa a esse lugar?",
      "required": false,
      "when": null,
      "memory_target": "reference.place.associated_contexts",
      "authoring_use": "Recolher contextos voluntários sem exigir frequência, horário ou residência.",
      "options": [
        {
          "id": "passear",
          "label": "Passear"
        },
        {
          "id": "estudar",
          "label": "Estudar"
        },
        {
          "id": "trabalhar",
          "label": "Trabalhar"
        },
        {
          "id": "comprar",
          "label": "Fazer compras"
        },
        {
          "id": "comer",
          "label": "Comer"
        },
        {
          "id": "encontrar",
          "label": "Encontrar pessoas"
        },
        {
          "id": "observar",
          "label": "Observar ou conhecer"
        },
        {
          "id": "lembrar",
          "label": "Lembrar de outra fase da vida"
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RLU-004",
      "theme_id": "lugares",
      "scope": "reference",
      "order": 1010,
      "stage": "detail",
      "type": "short_text",
      "prompt": "Qual ponto de referência você reconhece nesse lugar?",
      "required": false,
      "when": {
        "question_id": "RLU-002",
        "operator": "includes",
        "value": "ponto"
      },
      "memory_target": "reference.place.landmark",
      "authoring_use": "Obter uma âncora concreta sem necessidade de endereço completo."
    },
    {
      "id": "RLU-005",
      "theme_id": "lugares",
      "scope": "reference",
      "order": 1020,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Que relação entre duas partes desse lugar você lembra?",
      "required": false,
      "when": {
        "question_id": "RLU-002",
        "operator": "includes",
        "value": "organizacao"
      },
      "memory_target": "reference.place.spatial_relation",
      "authoring_use": "Apoiar explicações espaciais ou de organização em uma relação relatada, sem supor mapa preciso.",
      "hint": "Pode ser algo que fica perto, dentro, em frente ou depois de outra coisa."
    },
    {
      "id": "RLU-006",
      "theme_id": "lugares",
      "scope": "reference",
      "order": 1030,
      "stage": "relation",
      "type": "multi",
      "prompt": "Como você costuma se orientar nesse lugar?",
      "required": false,
      "when": {
        "question_id": "RLU-009",
        "operator": "equals",
        "value": "sim"
      },
      "memory_target": "reference.place.orientation",
      "authoring_use": "Identificar pistas de orientação realmente usadas, sem presumir capacidade espacial.",
      "options": [
        {
          "id": "pontos",
          "label": "Por pontos de referência"
        },
        {
          "id": "nomes",
          "label": "Por nomes ou placas"
        },
        {
          "id": "mapa",
          "label": "Por um mapa"
        },
        {
          "id": "sequencia",
          "label": "Pela sequência do caminho"
        },
        {
          "id": "companhia",
          "label": "Acompanhando alguém"
        },
        {
          "id": "nao_preciso",
          "label": "Não costumo precisar me orientar ali",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RLU-007",
      "theme_id": "lugares",
      "scope": "reference",
      "order": 1040,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Que ponto do caminho costuma indicar o próximo passo?",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RLU-006",
            "operator": "includes",
            "value": "pontos"
          },
          {
            "question_id": "RLU-006",
            "operator": "includes",
            "value": "sequencia"
          }
        ]
      },
      "memory_target": "reference.place.route_cue",
      "authoring_use": "Recolher uma relação condicional ou sequencial familiar, sem solicitar o trajeto da residência."
    },
    {
      "id": "RLU-008",
      "theme_id": "lugares",
      "scope": "reference",
      "order": 1050,
      "stage": "detail",
      "type": "short_text",
      "prompt": "O que você procura quando vai a esse lugar?",
      "required": false,
      "when": {
        "question_id": "RLU-009",
        "operator": "equals",
        "value": "sim"
      },
      "memory_target": "reference.place.visit_goal",
      "authoring_use": "Conhecer uma finalidade identificável para construir situações que não dependam de números ou datas arbitrários."
    },
    {
      "id": "RLU-010",
      "theme_id": "lugares",
      "scope": "reference",
      "order": 1060,
      "stage": "relation",
      "type": "multi",
      "prompt": "O que costuma contar quando você escolhe esse comércio ou restaurante?",
      "required": false,
      "when": {
        "all": [
          {
            "question_id": "RLU-001",
            "operator": "equals",
            "value": "comercio"
          },
          {
            "question_id": "RLU-009",
            "operator": "equals",
            "value": "sim"
          }
        ]
      },
      "memory_target": "reference.place.selection_criteria",
      "authoring_use": "Obter critérios de comparação conhecidos sem pedir gastos ou dados financeiros.",
      "options": [
        {
          "id": "localizacao",
          "label": "A localização"
        },
        {
          "id": "produto",
          "label": "O que encontro lá"
        },
        {
          "id": "ambiente",
          "label": "O ambiente"
        },
        {
          "id": "preco",
          "label": "O preço"
        },
        {
          "id": "conhecido",
          "label": "Já conhecer o lugar"
        },
        {
          "id": "companhia",
          "label": "A companhia"
        },
        {
          "id": "atendimento",
          "label": "O atendimento"
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RLU-011",
      "theme_id": "lugares",
      "scope": "reference",
      "order": 1070,
      "stage": "meaning",
      "type": "long_text",
      "prompt": "Se quiser, conte o que esse lugar representa na sua história.",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RLU-003",
            "operator": "includes",
            "value": "lembrar"
          },
          {
            "question_id": "RGC-005",
            "operator": "includes",
            "value": "fase"
          }
        ]
      },
      "memory_target": "reference.place.voluntary_history",
      "authoring_use": "Guardar significado declarado sem exigir um acontecimento íntimo ou afirmar permanência."
    },
    {
      "id": "RPE-001",
      "theme_id": "pessoas",
      "scope": "reference",
      "order": 1080,
      "stage": "entry",
      "type": "single",
      "prompt": "Por onde você quer começar agora?",
      "required": false,
      "when": null,
      "memory_target": "reference.kind",
      "authoring_use": "Oferecer ponto de partida concreto, sem exigir uma lista de pessoas importantes.",
      "options": [
        {
          "id": "pessoa",
          "label": "Uma pessoa"
        },
        {
          "id": "experiencia",
          "label": "Uma experiência"
        },
        {
          "id": "atividade",
          "label": "Uma atividade compartilhada"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RPE-002",
      "theme_id": "pessoas",
      "scope": "reference",
      "order": 1090,
      "stage": "familiarity",
      "type": "multi",
      "prompt": "Que situações ajudam você a lembrar dessa referência?",
      "required": false,
      "when": null,
      "memory_target": "reference.people.situational_cues",
      "authoring_use": "Facilitar lembrança por situações comuns, sem induzir relato de intimidade ou de acontecimento extraordinário.",
      "options": [
        {
          "id": "conversa",
          "label": "Conversar"
        },
        {
          "id": "trabalho",
          "label": "Trabalhar ou realizar uma tarefa"
        },
        {
          "id": "estudo",
          "label": "Estudar"
        },
        {
          "id": "cozinha",
          "label": "Preparar ou compartilhar comida"
        },
        {
          "id": "jogo",
          "label": "Jogar ou brincar"
        },
        {
          "id": "passeio",
          "label": "Passear"
        },
        {
          "id": "projeto",
          "label": "Fazer um projeto"
        },
        {
          "id": "encontro",
          "label": "Participar de um encontro"
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RPE-003",
      "theme_id": "pessoas",
      "scope": "reference",
      "order": 1100,
      "stage": "detail",
      "type": "short_text",
      "prompt": "Qual atividade concreta você associa a essa referência?",
      "required": false,
      "when": null,
      "memory_target": "reference.people.shared_activity",
      "authoring_use": "Obter uma ação reconhecível sem pedir identidade ou contato de outra pessoa."
    },
    {
      "id": "RPE-004",
      "theme_id": "pessoas",
      "scope": "reference",
      "order": 1110,
      "stage": "relation",
      "type": "multi",
      "prompt": "Como as pessoas participam dessa atividade?",
      "required": false,
      "when": {
        "question_id": "RPE-003",
        "operator": "answered"
      },
      "memory_target": "reference.people.participation",
      "authoring_use": "Recolher relações de cooperação, divisão e sequência sem presumir papéis ou vínculos.",
      "options": [
        {
          "id": "dividem",
          "label": "Dividem tarefas"
        },
        {
          "id": "revezam",
          "label": "Revezam-se"
        },
        {
          "id": "orientam",
          "label": "Uma orienta outra"
        },
        {
          "id": "decidem",
          "label": "Decidem juntas"
        },
        {
          "id": "independentes",
          "label": "Cada uma faz uma parte independentemente"
        },
        {
          "id": "acompanham",
          "label": "Acompanham o que outra pessoa faz"
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RPE-005",
      "theme_id": "pessoas",
      "scope": "reference",
      "order": 1120,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Qual parte depende da participação de outra pessoa?",
      "required": false,
      "when": {
        "any": [
          {
            "question_id": "RPE-004",
            "operator": "includes",
            "value": "dividem"
          },
          {
            "question_id": "RPE-004",
            "operator": "includes",
            "value": "revezam"
          },
          {
            "question_id": "RPE-004",
            "operator": "includes",
            "value": "orientam"
          }
        ]
      },
      "memory_target": "reference.people.dependency",
      "authoring_use": "Obter dependência concreta, sem atribuir competência, personalidade ou obrigação a alguém."
    },
    {
      "id": "RPE-006",
      "theme_id": "pessoas",
      "scope": "reference",
      "order": 1130,
      "stage": "detail",
      "type": "short_text",
      "prompt": "Que momento dessa atividade você lembra com facilidade?",
      "required": false,
      "when": {
        "question_id": "RPE-003",
        "operator": "answered"
      },
      "memory_target": "reference.people.remembered_moment",
      "authoring_use": "Recolher um recorte identificável sem exigir narrativa completa."
    },
    {
      "id": "RPE-007",
      "theme_id": "pessoas",
      "scope": "reference",
      "order": 1140,
      "stage": "familiarity",
      "type": "single",
      "prompt": "Como você conhece essa experiência?",
      "required": false,
      "when": {
        "question_id": "RPE-001",
        "operator": "equals",
        "value": "experiencia"
      },
      "memory_target": "reference.people.experience_origin",
      "authoring_use": "Distinguir participação e relato sem certificar exatidão das lembranças.",
      "options": [
        {
          "id": "vivi",
          "label": "Somente por ter participado dela"
        },
        {
          "id": "relato",
          "label": "Somente por relatos"
        },
        {
          "id": "ambos",
          "label": "Por participação e também por relatos"
        },
        {
          "id": "nao_sei",
          "label": "Não consigo separar agora"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RPE-008",
      "theme_id": "pessoas",
      "scope": "reference",
      "order": 1150,
      "stage": "relation",
      "type": "single",
      "prompt": "Há algo dessa experiência que você usa em outras situações?",
      "required": false,
      "when": {
        "question_id": "RPE-001",
        "operator": "equals",
        "value": "experiencia"
      },
      "memory_target": "reference.people.carryover_present",
      "authoring_use": "Abrir aprofundamento somente se a pessoa identifica uma aplicação; não exigir lição de vida.",
      "options": [
        {
          "id": "sim",
          "label": "Sim"
        },
        {
          "id": "nao",
          "label": "Não"
        },
        {
          "id": "nao_sei",
          "label": "Não sei dizer"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RPE-009",
      "theme_id": "pessoas",
      "scope": "reference",
      "order": 1160,
      "stage": "relation",
      "type": "short_text",
      "prompt": "O que você passou a usar em outras situações?",
      "required": false,
      "when": {
        "question_id": "RPE-008",
        "operator": "equals",
        "value": "sim"
      },
      "memory_target": "reference.people.carryover_relation",
      "authoring_use": "Preservar uma relação transferida declarada sem inferir transformação psicológica."
    },
    {
      "id": "RPE-010",
      "theme_id": "pessoas",
      "scope": "reference",
      "order": 1170,
      "stage": "meaning",
      "type": "multi",
      "prompt": "Que partes você gostaria de reconhecer num exemplo de estudo?",
      "required": false,
      "when": null,
      "memory_target": "reference.people.reuse_focus",
      "authoring_use": "Escolher foco de reaproveitamento sem confundir essa preferência com autorização de compartilhamento.",
      "options": [
        {
          "id": "atividade",
          "label": "A atividade"
        },
        {
          "id": "objetos",
          "label": "Os objetos envolvidos"
        },
        {
          "id": "relacoes",
          "label": "As relações entre as partes"
        },
        {
          "id": "nomes",
          "label": "Os nomes ou apelidos que eu fornecer"
        },
        {
          "id": "situacao",
          "label": "A situação que contei"
        },
        {
          "id": "nenhuma",
          "label": "Prefiro não usar esta referência nos exemplos",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RPE-011",
      "theme_id": "pessoas",
      "scope": "reference",
      "order": 1180,
      "stage": "detail",
      "type": "long_text",
      "prompt": "Se quiser, conte uma parte dessa situação com suas palavras.",
      "required": false,
      "when": {
        "question_id": "RPE-006",
        "operator": "answered"
      },
      "memory_target": "reference.people.voluntary_episode",
      "authoring_use": "Guardar expressão própria com extensão livre; não reconstruir detalhes ausentes."
    },
    {
      "id": "RES-001",
      "theme_id": "estudos",
      "scope": "theme",
      "order": 1190,
      "stage": "entry",
      "type": "multi",
      "prompt": "Como você teve contato com coisas que já estudou?",
      "required": false,
      "when": null,
      "memory_target": "theme.estudos.contact",
      "authoring_use": "Incluir estudo informal e prática sem exigir escolaridade ou tratar curso concluído como domínio.",
      "options": [
        {
          "id": "escola",
          "label": "Na escola"
        },
        {
          "id": "curso",
          "label": "Num curso"
        },
        {
          "id": "livro",
          "label": "Em livros ou textos"
        },
        {
          "id": "pratica",
          "label": "Fazendo alguma coisa"
        },
        {
          "id": "conversa",
          "label": "Conversando"
        },
        {
          "id": "video_audio",
          "label": "Com vídeos ou áudios"
        },
        {
          "id": "projeto",
          "label": "Num projeto"
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RES-002",
      "theme_id": "estudos",
      "scope": "reference",
      "order": 1200,
      "stage": "entry",
      "type": "single",
      "prompt": "O que você quer registrar agora?",
      "required": false,
      "when": null,
      "memory_target": "reference.kind",
      "authoring_use": "Permitir um tópico pequeno e conhecido em lugar de exigir toda a formação acadêmica.",
      "options": [
        {
          "id": "assunto",
          "label": "Um assunto"
        },
        {
          "id": "conceito",
          "label": "Um conceito"
        },
        {
          "id": "procedimento",
          "label": "Um procedimento"
        },
        {
          "id": "exercicio",
          "label": "Um exercício ou problema"
        },
        {
          "id": "experimento",
          "label": "Um experimento"
        },
        {
          "id": "material",
          "label": "Um material de estudo"
        }
      ],
      "allow_custom": false
    },
    {
      "id": "RES-003",
      "theme_id": "estudos",
      "scope": "reference",
      "order": 1210,
      "stage": "familiarity",
      "type": "multi",
      "prompt": "O que você lembra desse estudo?",
      "required": false,
      "when": null,
      "memory_target": "reference.study.recalled_aspects",
      "authoring_use": "Separar exposição, lembrança e explicação; não atribuir domínio técnico automaticamente.",
      "options": [
        {
          "id": "exemplo",
          "label": "Um exemplo"
        },
        {
          "id": "explicacao",
          "label": "Uma explicação"
        },
        {
          "id": "passos",
          "label": "Alguns passos"
        },
        {
          "id": "comparacao",
          "label": "Uma comparação"
        },
        {
          "id": "palavras",
          "label": "Algumas palavras"
        },
        {
          "id": "aplicacao",
          "label": "Uma aplicação"
        },
        {
          "id": "nome",
          "label": "Só o nome",
          "exclusive": true
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RES-004",
      "theme_id": "estudos",
      "scope": "reference",
      "order": 1220,
      "stage": "detail",
      "type": "short_text",
      "prompt": "Que exemplo desse assunto você lembra?",
      "required": false,
      "when": {
        "question_id": "RES-003",
        "operator": "includes",
        "value": "exemplo"
      },
      "memory_target": "reference.study.known_example",
      "authoring_use": "Recolher referência cognitiva existente, a ser verificada antes de reutilizar."
    },
    {
      "id": "RES-005",
      "theme_id": "estudos",
      "scope": "reference",
      "order": 1230,
      "stage": "detail",
      "type": "short_text",
      "prompt": "Como você explicaria essa ideia com suas palavras?",
      "required": false,
      "when": {
        "question_id": "RES-003",
        "operator": "includes",
        "value": "explicacao"
      },
      "memory_target": "reference.study.own_explanation",
      "authoring_use": "Preservar uma explicação declarada para o autor identificar apoios sem corrigir a redação como prova."
    },
    {
      "id": "RES-006",
      "theme_id": "estudos",
      "scope": "reference",
      "order": 1240,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Qual passo desse procedimento você consegue repetir?",
      "required": false,
      "when": {
        "question_id": "RES-003",
        "operator": "includes",
        "value": "passos"
      },
      "memory_target": "reference.study.known_step",
      "authoring_use": "Identificar uma operação familiar sem supor que todos os passos são conhecidos."
    },
    {
      "id": "RES-007",
      "theme_id": "estudos",
      "scope": "reference",
      "order": 1250,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Que diferença entre duas coisas desse assunto você lembra?",
      "required": false,
      "when": {
        "question_id": "RES-003",
        "operator": "includes",
        "value": "comparacao"
      },
      "memory_target": "reference.study.known_distinction",
      "authoring_use": "Obter contraste conceitual declarado sem fabricar conhecimento prévio."
    },
    {
      "id": "RES-008",
      "theme_id": "estudos",
      "scope": "reference",
      "order": 1260,
      "stage": "relation",
      "type": "short_text",
      "prompt": "Em que situação você já usou algo desse estudo?",
      "required": false,
      "when": {
        "question_id": "RES-003",
        "operator": "includes",
        "value": "aplicacao"
      },
      "memory_target": "reference.study.application_context",
      "authoring_use": "Recolher aplicação relatada, distinguindo fazer uma tarefa de conhecer toda a teoria."
    },
    {
      "id": "RES-009",
      "theme_id": "estudos",
      "scope": "reference",
      "order": 1270,
      "stage": "relation",
      "type": "multi",
      "prompt": "O que você já fez para entender esse assunto?",
      "required": false,
      "when": null,
      "memory_target": "reference.study.used_strategies",
      "authoring_use": "Registrar estratégias efetivamente usadas, sem classificar um estilo fixo de aprendizagem.",
      "options": [
        {
          "id": "reler",
          "label": "Reler"
        },
        {
          "id": "resolver",
          "label": "Resolver exemplos ou questões"
        },
        {
          "id": "perguntar",
          "label": "Perguntar a alguém"
        },
        {
          "id": "comparar",
          "label": "Comparar casos"
        },
        {
          "id": "representar",
          "label": "Desenhar ou organizar as partes"
        },
        {
          "id": "explicar",
          "label": "Explicar para alguém"
        },
        {
          "id": "praticar",
          "label": "Experimentar na prática"
        }
      ],
      "allow_custom": true
    },
    {
      "id": "RES-010",
      "theme_id": "estudos",
      "scope": "reference",
      "order": 1280,
      "stage": "detail",
      "type": "short_text",
      "prompt": "Qual palavra desse assunto você reconhece, mas gostaria de entender melhor?",
      "required": false,
      "when": {
        "question_id": "RES-003",
        "operator": "includes",
        "value": "palavras"
      },
      "memory_target": "reference.study.term_to_revisit",
      "authoring_use": "Identificar familiaridade nominal e necessidade de apoio sem tratar a lacuna como incapacidade."
    },
    {
      "id": "RES-011",
      "theme_id": "estudos",
      "scope": "reference",
      "order": 1290,
      "stage": "meaning",
      "type": "long_text",
      "prompt": "Se quiser, conte uma maneira de fazer algo que você associa a esse estudo.",
      "required": false,
      "when": {
        "question_id": "RES-003",
        "operator": "includes",
        "value": "aplicacao"
      },
      "memory_target": "reference.study.voluntary_life_application",
      "authoring_use": "Guardar relação entre estudo anterior e prática própria sem exigir impacto extraordinário."
    }
  ],
  "recommended_routes": {
    "opening_choice": {
      "max_questions_before_core": 1,
      "question_by_theme": {
        "cozinha": "RCO-001",
        "musica": "RMU-001",
        "livros": "RLI-001",
        "filmes": "RFI-001",
        "jogos": "RJO-001",
        "ideias": "RID-001",
        "atividades": "RAT-001",
        "lugares": "RLU-001",
        "pessoas": "RPE-001",
        "estudos": "RES-001"
      },
      "rule": "No tema recém-aberto, oferecer esta única pergunta de escolhas como pista inicial, com Pular. Se já existe resposta temática atual, não repeti-la automaticamente; ir à identificação. Navegação em um cartão nunca registra resposta.",
      "max_initial_stage_prompts_including_core": 5,
      "do_not_add_kind_question_after_a_theme_entry": true,
      "scope_rule": "Entradas de lugares e pessoas são do registro corrente; as demais são do tema. Não herdar tipo ou conteúdo de outra referência."
    },
    "core_reference": {
      "question_ids": [
        "RGC-001",
        "RGC-007",
        "RGC-005",
        "RGC-006"
      ],
      "max_initial_prompts": 4,
      "description": "Começo curto: identificação livre, aspecto lembrado, significado declarado e preferência de uso. Cada passo pode ser pulado; depois oferecer parada e edição.",
      "theme_specific_familiarity_can_replace": "RGC-007",
      "must_not_duplicate_equivalent_familiarity_questions_in_same_visit": true,
      "after_core": "Revisar o cartão desta referência. Quando elegível, oferecer um complemento concreto curto em destaque, sem menu intermediário. A pessoa pode terminar sem respondê-lo, acrescentar outra referência ou escolher um aprofundamento."
    },
    "named_reference": {
      "question_id": "RGC-001",
      "exact_name_required": false,
      "accepted_identification": [
        "nome",
        "apelido",
        "descrição curta"
      ],
      "prompt_by_theme": {
        "cozinha": "Que prato, ingrediente ou preparo vem à sua lembrança?",
        "musica": "Qual música, artista, álbum ou playlist vem à sua lembrança?",
        "livros": "Que livro, história ou personagem vem à sua lembrança?",
        "filmes": "Que filme, série, cena ou personagem vem à sua lembrança?",
        "jogos": "Que jogo, partida ou regra vem à sua lembrança?",
        "ideias": "Que ideia, autor, texto ou tradição vem à sua lembrança?",
        "atividades": "Que atividade, ferramenta ou projeto vem à sua lembrança?",
        "lugares": "Que lugar você reconhece com facilidade?",
        "pessoas": "Que pessoa ou situação compartilhada vem à sua lembrança?",
        "estudos": "Que assunto, conceito ou procedimento de estudo vem à sua lembrança?"
      },
      "hint": "Pode usar um nome, apelido ou descrição curta. Uma referência por vez.",
      "render_rule": "Usar o enunciado estático do tema; a rota Outra referência usa o prompt da própria RGC-001. Salvar qual enunciado e versão foram exibidos, sem preencher o campo pela escolha anterior.",
      "if_skipped": "Não inventar nome nem referência. O rascunho pode existir somente se houver outro conteúdo fornecido; não tratá-lo como apoio concreto de autoria enquanto não for identificável.",
      "hint_by_theme": {
        "cozinha": "Pode ser algo que costuma comer, preparar ou reconhecer. Uma descrição basta.",
        "musica": "Pode ser algo que voltou a ouvir ou associa a uma fase da vida. Não precisa lembrar o título.",
        "livros": "Pode ser uma história lida, ouvida ou contada. Um personagem ou uma descrição também serve.",
        "filmes": "Pode ser uma cena ou personagem que reconhece, mesmo sem lembrar o título.",
        "jogos": "Pode ser um jogo ou uma brincadeira que conhece, no celular, no computador ou fora deles.",
        "ideias": "Pode ser uma pergunta, frase ou distinção que reconhece. Não precisa concordar com ela.",
        "atividades": "Pode ser algo que faz, acompanha ou já fez. Não precisa estar ligado a um emprego.",
        "lugares": "Pode ser um lugar da rotina ou conhecido por visitas, imagens ou relatos.",
        "pessoas": "Pode ser alguém de antes ou de hoje, ou uma atividade compartilhada. Um apelido basta.",
        "estudos": "Pode ser algo reconhecível da escola, de um curso, do trabalho ou de uma conversa."
      },
      "hint_display_rule": "Mostrar no máximo uma pista curta do tema junto do campo; não acumular todas as pistas ou convertê-las em perguntas obrigatórias. Uma pista não preenche resposta nem sugere que algum episódio de fato aconteceu."
    },
    "concrete_follow_up": {
      "question_id": "RGC-008",
      "label": "Acrescentar uma parte que você lembra",
      "max_prompts": 1,
      "trigger": "Oferecer em destaque depois do núcleo, quando RGC-007 tem pelo menos um aspecto concreto selecionado e RGC-008 ainda não foi respondida no registro atual. A oferta não abre automaticamente um relato.",
      "placement": "No resumo imediato da referência, visível junto de Concluir; não depender de encontrar um menu abstrato de aprofundamento.",
      "selection_question_id": "RGC-007",
      "variant_priority": [
        "sequencia",
        "relacao",
        "funcionamento",
        "ideia",
        "situacao"
      ],
      "variant_prompts": [
        {
          "source_option_id": "sequencia",
          "prompt": "Nessa sequência, o que acontece antes de quê?",
          "hint": "Uma ordem de duas etapas já é suficiente."
        },
        {
          "source_option_id": "relacao",
          "prompt": "Que relação entre duas coisas ou pessoas desta referência você lembra?",
          "hint": "Pode dizer o que uma faz com a outra, de que depende ou como se organizam."
        },
        {
          "source_option_id": "funcionamento",
          "prompt": "Qual ação você reconhece no funcionamento disso?",
          "hint": "Pode ser uma ação conhecida. Não precisa explicar tudo."
        },
        {
          "source_option_id": "ideia",
          "prompt": "Que ideia dessa referência você lembra com suas palavras?",
          "hint": "Pode escrever poucas palavras, sem precisar explicar a obra inteira."
        },
        {
          "source_option_id": "situacao",
          "prompt": "O que aconteceu nessa situação e você lembra com facilidade?",
          "hint": "Pode contar somente um acontecimento, sem nomes ou datas exatas."
        }
      ],
      "deterministic_rule": "Escolher a primeira variante cuja source_option_id está explicitamente selecionada, na ordem variant_priority. Salvar a variante apresentada junto da resposta. Não interpretar texto nem perguntar todas as variantes.",
      "if_only_name_or_no_detail": "Não oferecer pergunta de detalhe. Manter a referência limitada ao que foi informado, oferecer apoio facultativo RGC-012 e permitir concluir.",
      "if_specific_familiarity_replaces_common": "Não fabricar RGC-007. Um único candidato específico do tema, com when verdadeiro e apoiado por escolha explícita, pode ocupar este complemento. Caso não exista, concluir sem inventar detalhe.",
      "missing_answer_semantics": "Sem resposta concreta, registrar a lacuna e não anunciar o registro como relação familiar já comprovada. Nenhuma redação ou quantidade mínima é exigida.",
      "same_visit_repetition": "Se o estudante respondeu ou pulou esse convite, não reapresentá-lo automaticamente na mesma visita."
    },
    "own_reference": {
      "theme_id": null,
      "label": "Outra referência",
      "question_ids": [
        "RGC-001",
        "RGC-007",
        "RGC-005",
        "RGC-006"
      ],
      "description": "Entrada livre curta, sem exigir encaixe nos dez temas nem abrir uma nova taxonomia fixa. Reutiliza as perguntas comuns."
    },
    "history_optional": {
      "label": "A história desta referência",
      "candidate_ids": [
        "RGC-002",
        "RGC-003",
        "RGC-004",
        "RGC-009",
        "RGC-015"
      ],
      "selection_rule": "Mostrar somente o aprofundamento escolhido e os candidatos pertinentes. Duração ou frequência não são pré-requisitos de significado."
    },
    "relation_optional": {
      "label": "Uma relação que você conhece",
      "candidate_ids": [
        "RGC-008",
        "RGC-010",
        "RGC-013",
        "RGC-014"
      ],
      "selection_rule": "Usar no máximo uma pergunta delimitada por vez. A comparação livre é facultativa; não exigir um relato inteiro."
    },
    "story_optional": {
      "label": "Contar uma situação",
      "candidate_ids": [
        "RGC-011",
        "RGC-016"
      ],
      "selection_rule": "Abrir somente por escolha explícita. O relato não recebe nota nem exige correção pelo MCP."
    },
    "context_support_optional": {
      "label": "Apoio para reconhecer",
      "candidate_ids": [
        "RGC-012"
      ],
      "selection_rule": "Oferecer quando faltarem detalhes ou quando a pessoa desejar um lembrete; não presumir domínio."
    },
    "optional_blocks": [
      {
        "theme_id": "cozinha",
        "theme_entry_id": "RCO-001",
        "reference_kind_id": "RCO-002",
        "familiarity_candidate_ids": [
          "RCO-003",
          "RCO-004"
        ],
        "relation_candidate_ids": [
          "RCO-005",
          "RCO-006",
          "RCO-007",
          "RCO-010",
          "RCO-011"
        ],
        "detail_candidate_ids": [
          "RCO-008",
          "RCO-009",
          "RCO-012"
        ],
        "entry_rule": "O cartão do tema abre o começo curto ou uma referência já salva. As perguntas de entrada temática e de tipo são opcionais; não somar todas antes do núcleo.",
        "expansion_rule": "Abrir candidatos somente por escolha de aprofundamento e quando when for verdadeiro. Não perguntar todos os IDs desta lista nem usar uma resposta de outra referência."
      },
      {
        "theme_id": "musica",
        "theme_entry_id": "RMU-001",
        "reference_kind_id": "RMU-002",
        "familiarity_candidate_ids": [
          "RMU-003"
        ],
        "relation_candidate_ids": [
          "RMU-005",
          "RMU-006",
          "RMU-007",
          "RMU-009",
          "RMU-010",
          "RMU-011"
        ],
        "detail_candidate_ids": [
          "RMU-004",
          "RMU-008",
          "RMU-012"
        ],
        "entry_rule": "O cartão do tema abre o começo curto ou uma referência já salva. As perguntas de entrada temática e de tipo são opcionais; não somar todas antes do núcleo.",
        "expansion_rule": "Abrir candidatos somente por escolha de aprofundamento e quando when for verdadeiro. Não perguntar todos os IDs desta lista nem usar uma resposta de outra referência."
      },
      {
        "theme_id": "livros",
        "theme_entry_id": "RLI-001",
        "reference_kind_id": "RLI-002",
        "familiarity_candidate_ids": [
          "RLI-003"
        ],
        "relation_candidate_ids": [
          "RLI-005",
          "RLI-006",
          "RLI-007",
          "RLI-009"
        ],
        "detail_candidate_ids": [
          "RLI-004",
          "RLI-008",
          "RLI-010"
        ],
        "entry_rule": "O cartão do tema abre o começo curto ou uma referência já salva. As perguntas de entrada temática e de tipo são opcionais; não somar todas antes do núcleo.",
        "expansion_rule": "Abrir candidatos somente por escolha de aprofundamento e quando when for verdadeiro. Não perguntar todos os IDs desta lista nem usar uma resposta de outra referência."
      },
      {
        "theme_id": "filmes",
        "theme_entry_id": "RFI-001",
        "reference_kind_id": "RFI-002",
        "familiarity_candidate_ids": [
          "RFI-003"
        ],
        "relation_candidate_ids": [
          "RFI-005",
          "RFI-006",
          "RFI-007",
          "RFI-009",
          "RFI-011"
        ],
        "detail_candidate_ids": [
          "RFI-004",
          "RFI-008",
          "RFI-010"
        ],
        "entry_rule": "O cartão do tema abre o começo curto ou uma referência já salva. As perguntas de entrada temática e de tipo são opcionais; não somar todas antes do núcleo.",
        "expansion_rule": "Abrir candidatos somente por escolha de aprofundamento e quando when for verdadeiro. Não perguntar todos os IDs desta lista nem usar uma resposta de outra referência."
      },
      {
        "theme_id": "jogos",
        "theme_entry_id": "RJO-001",
        "reference_kind_id": "RJO-002",
        "familiarity_candidate_ids": [
          "RJO-003"
        ],
        "relation_candidate_ids": [
          "RJO-004",
          "RJO-005",
          "RJO-006",
          "RJO-007",
          "RJO-008",
          "RJO-009",
          "RJO-010",
          "RJO-011"
        ],
        "detail_candidate_ids": [
          "RJO-012"
        ],
        "entry_rule": "O cartão do tema abre o começo curto ou uma referência já salva. As perguntas de entrada temática e de tipo são opcionais; não somar todas antes do núcleo.",
        "expansion_rule": "Abrir candidatos somente por escolha de aprofundamento e quando when for verdadeiro. Não perguntar todos os IDs desta lista nem usar uma resposta de outra referência."
      },
      {
        "theme_id": "ideias",
        "theme_entry_id": "RID-001",
        "reference_kind_id": "RID-002",
        "familiarity_candidate_ids": [
          "RID-003"
        ],
        "relation_candidate_ids": [
          "RID-004",
          "RID-005",
          "RID-006",
          "RID-007",
          "RID-009"
        ],
        "detail_candidate_ids": [
          "RID-008",
          "RID-010",
          "RID-011"
        ],
        "entry_rule": "O cartão do tema abre o começo curto ou uma referência já salva. As perguntas de entrada temática e de tipo são opcionais; não somar todas antes do núcleo.",
        "expansion_rule": "Abrir candidatos somente por escolha de aprofundamento e quando when for verdadeiro. Não perguntar todos os IDs desta lista nem usar uma resposta de outra referência."
      },
      {
        "theme_id": "atividades",
        "theme_entry_id": "RAT-001",
        "reference_kind_id": "RAT-002",
        "familiarity_candidate_ids": [],
        "relation_candidate_ids": [
          "RAT-003",
          "RAT-004",
          "RAT-005",
          "RAT-006",
          "RAT-007",
          "RAT-008",
          "RAT-009",
          "RAT-010",
          "RAT-011",
          "RAT-012"
        ],
        "detail_candidate_ids": [],
        "entry_rule": "O cartão do tema abre o começo curto ou uma referência já salva. As perguntas de entrada temática e de tipo são opcionais; não somar todas antes do núcleo.",
        "expansion_rule": "Abrir candidatos somente por escolha de aprofundamento e quando when for verdadeiro. Não perguntar todos os IDs desta lista nem usar uma resposta de outra referência."
      },
      {
        "theme_id": "lugares",
        "theme_entry_id": null,
        "reference_kind_id": "RLU-001",
        "familiarity_candidate_ids": [
          "RLU-002",
          "RLU-009"
        ],
        "relation_candidate_ids": [
          "RLU-005",
          "RLU-006",
          "RLU-007",
          "RLU-010"
        ],
        "detail_candidate_ids": [
          "RLU-003",
          "RLU-004",
          "RLU-008",
          "RLU-011"
        ],
        "entry_rule": "O cartão do tema abre o começo curto ou uma referência já salva. As perguntas de entrada temática e de tipo são opcionais; não somar todas antes do núcleo.",
        "expansion_rule": "Abrir candidatos somente por escolha de aprofundamento e quando when for verdadeiro. Não perguntar todos os IDs desta lista nem usar uma resposta de outra referência."
      },
      {
        "theme_id": "pessoas",
        "theme_entry_id": null,
        "reference_kind_id": "RPE-001",
        "familiarity_candidate_ids": [
          "RPE-007"
        ],
        "relation_candidate_ids": [
          "RPE-003",
          "RPE-004",
          "RPE-005",
          "RPE-008",
          "RPE-009"
        ],
        "detail_candidate_ids": [
          "RPE-002",
          "RPE-006",
          "RPE-010",
          "RPE-011"
        ],
        "entry_rule": "O cartão do tema abre o começo curto ou uma referência já salva. As perguntas de entrada temática e de tipo são opcionais; não somar todas antes do núcleo.",
        "expansion_rule": "Abrir candidatos somente por escolha de aprofundamento e quando when for verdadeiro. Não perguntar todos os IDs desta lista nem usar uma resposta de outra referência."
      },
      {
        "theme_id": "estudos",
        "theme_entry_id": "RES-001",
        "reference_kind_id": "RES-002",
        "familiarity_candidate_ids": [
          "RES-003"
        ],
        "relation_candidate_ids": [
          "RES-006",
          "RES-007",
          "RES-008",
          "RES-009"
        ],
        "detail_candidate_ids": [
          "RES-004",
          "RES-005",
          "RES-010",
          "RES-011"
        ],
        "entry_rule": "O cartão do tema abre o começo curto ou uma referência já salva. As perguntas de entrada temática e de tipo são opcionais; não somar todas antes do núcleo.",
        "expansion_rule": "Abrir candidatos somente por escolha de aprofundamento e quando when for verdadeiro. Não perguntar todos os IDs desta lista nem usar uma resposta de outra referência."
      }
    ]
  }
};
