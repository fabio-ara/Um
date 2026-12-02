/** Stable optional repertoire bank. Adapted and editorially checked from Um consolidation 2.1.0. */
export const profileBank={
  "version": "1.1.0",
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
      "id": "audiovisual",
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
      "id": "praticas",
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
      "id": "aprendizados",
      "label": "O que já estudei"
    }
  ],
  "questions": [
    {
      "id": "QFP-00",
      "section": "temas",
      "type": "multiple",
      "prompt": "Sobre o que você gostaria de contar?",
      "options": [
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
          "id": "audiovisual",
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
          "id": "praticas",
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
          "id": "aprendizados",
          "label": "O que já estudei"
        }
      ],
      "purpose": "Escolher módulos facultativos; não inferir familiaridade ou crença pela seleção.",
      "showWhen": null
    },
    {
      "id": "QFP-01",
      "section": "cozinha",
      "type": "text",
      "prompt": "Quais pratos ou preparos você conhece bem? Se quiser, conte como um deles é feito.",
      "purpose": "Referências concretas de sequência, dependências e transformação. Não presumir saber cozinhar só por gostar de comer.",
      "showWhen": {
        "questionId": "QFP-00",
        "operator": "includes",
        "value": "cozinha"
      }
    },
    {
      "id": "QFP-02",
      "section": "musica",
      "type": "text",
      "prompt": "Quais artistas, álbuns ou músicas você lembra com facilidade? O que chama sua atenção neles?",
      "purpose": "Identificar referências e relações familiares; não reproduzir letras protegidas nem inventar significados atribuídos.",
      "showWhen": {
        "questionId": "QFP-00",
        "operator": "includes",
        "value": "musica"
      }
    },
    {
      "id": "QFP-03",
      "section": "livros",
      "type": "text",
      "prompt": "Há livros, autores, personagens ou histórias que você reconhece bem? Conte o que lembra de uma referência.",
      "purpose": "Distinguir conhecimento de título, recordação de episódio e compreensão; verificar fatos em fonte antes de ensinar.",
      "showWhen": {
        "questionId": "QFP-00",
        "operator": "includes",
        "value": "livros"
      }
    },
    {
      "id": "QFP-04",
      "section": "audiovisual",
      "type": "text",
      "prompt": "Quais filmes ou séries você lembra bem? Se quiser, descreva uma personagem ou situação.",
      "purpose": "Obter situação efetivamente lembrada sem presumir que a pessoa conhece todas as personagens da obra.",
      "showWhen": {
        "questionId": "QFP-00",
        "operator": "includes",
        "value": "audiovisual"
      }
    },
    {
      "id": "QFP-05",
      "section": "jogos",
      "type": "text",
      "prompt": "Há algum jogo que você conhece bem? Conte uma regra, situação ou decisão que costuma encontrar nele.",
      "purpose": "Referências para regras, estados, condições e estratégias, sem inventar experiência com outros jogos.",
      "showWhen": {
        "questionId": "QFP-00",
        "operator": "includes",
        "value": "jogos"
      }
    },
    {
      "id": "QFP-06",
      "section": "ideias",
      "type": "text",
      "prompt": "Há ideias, autores ou tradições que você gosta de estudar? O que entende ou questiona em uma dessas referências?",
      "purpose": "Referências intelectuais e interpretações declaradas; não inferir convicção religiosa, filosófica ou personalidade.",
      "showWhen": {
        "questionId": "QFP-00",
        "operator": "includes",
        "value": "ideias"
      }
    },
    {
      "id": "QFP-07",
      "section": "praticas",
      "type": "text",
      "prompt": "Que atividade do seu dia a dia você sabe explicar? Conte como faz ou como organiza alguma parte dela.",
      "purpose": "Obter relações concretas e linguagem própria; não inferir domínio técnico pela profissão.",
      "showWhen": {
        "questionId": "QFP-00",
        "operator": "includes",
        "value": "praticas"
      }
    },
    {
      "id": "QFP-08",
      "section": "lugares",
      "type": "text",
      "prompt": "Há lugares que você conhece bem e gostaria de usar como referência? Pode contar o que reconhece neles.",
      "purpose": "Contexto espacial e cultural facultativo; não pedir endereço, geolocalização ou rotina exata.",
      "showWhen": {
        "questionId": "QFP-00",
        "operator": "includes",
        "value": "lugares"
      }
    },
    {
      "id": "QFP-09",
      "section": "pessoas",
      "type": "text",
      "prompt": "Se quiser, conte uma situação que lembra com alguém importante para você. Pode usar apelidos.",
      "purpose": "Episódio realmente declarado, com cuidado com terceiros; não exigir intimidade nem conflitos.",
      "showWhen": {
        "questionId": "QFP-00",
        "operator": "includes",
        "value": "pessoas"
      }
    },
    {
      "id": "QFP-10",
      "section": "aprendizados",
      "type": "text",
      "prompt": "O que você já estudou e lembra com facilidade? Pode contar um exemplo do que consegue explicar.",
      "purpose": "Conhecimento declarado com exemplo; não atribuir domínio por curso frequentado ou diploma.",
      "showWhen": {
        "questionId": "QFP-00",
        "operator": "includes",
        "value": "aprendizados"
      }
    },
    {
      "id": "QFP-11",
      "section": "interesse_adicionado",
      "type": "reference_list",
      "prompt": "Que interesse você gostaria de acrescentar?",
      "purpose": "Acolher tema não listado com nome e expressão própria.",
      "showWhen": {
        "action": "adicionar_interesse"
      },
      "fields": [
        {
          "id": "name",
          "label": "Interesse",
          "type": "text"
        },
        {
          "id": "description",
          "label": "O que conhece ou gosta nele",
          "type": "text",
          "optional": true
        }
      ]
    },
    {
      "id": "QFP-12",
      "section": "relacoes",
      "type": "text",
      "prompt": "Escolha algo que conhece e explique como funciona ou por que faz sentido para você.",
      "purpose": "Observar relações expressas, vocabulário e interpretações sem avaliação gramatical ou psicológica.",
      "showWhen": {
        "action": "contar_mais"
      }
    },
    {
      "id": "QFP-13",
      "section": "relacoes",
      "type": "text",
      "prompt": "Você vê alguma relação entre duas coisas que mencionou? Se quiser, explique essa relação.",
      "purpose": "Obter associação já percebida; não exigir relações artificiais ou inferir integração psicológica.",
      "showWhen": {
        "action": "relacionar_referencias"
      }
    },
    {
      "id": "QFP-14",
      "section": "familiaridade",
      "type": "single",
      "prompt": "O que melhor descreve o que você lembra desta referência agora?",
      "options": [
        {
          "id": "apenas_nome",
          "label": "Reconheço só o nome"
        },
        {
          "id": "alguns_detalhes",
          "label": "Lembro alguns detalhes, mas não consigo explicar bem"
        },
        {
          "id": "consigo_explicar",
          "label": "Consigo explicar uma situação, ideia ou funcionamento"
        },
        {
          "id": "nao_lembro",
          "label": "Não lembro agora"
        }
      ],
      "purpose": "Autodeclaração ordinal sobre uma referência selecionada; não diagnóstico de domínio.",
      "showWhen": {
        "action": "detalhar_referencia",
        "requiresSelectedReference": true
      }
    },
    {
      "id": "QFP-15",
      "section": "controle_de_uso",
      "type": "reference_selection",
      "prompt": "Há referências que você quer manter somente para si?",
      "purpose": "Excluir do contexto de autoria e compartilhamento as referências escolhidas, sem enviar seus valores como lista de proibição.",
      "showWhen": {
        "action": "rever_uso_das_referencias"
      },
      "externalExport": "never"
    }
  ]
} as const;
