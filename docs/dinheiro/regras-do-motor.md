# Regras do Motor de Saldo

02/10/2026 · Reif · Dúvidas D1 a D7 decididas

Este documento é a especificação do **motor de saldo**: o módulo que calcula a projeção mês a mês (stack, seção 4, regras 3 a 5). Ele vem antes do código. Cada regra aqui vira um ou mais testes, e o motor não muda sem que este documento mude junto.

Ele parte da [Auditoria](auditoria-planilha-financeira.md) (seção 4), do [Planejamento](planejamento-produto.md) (seções 8 e 9) e da [Stack](stack-tecnica.md) (seção 4). Não define banco de dados nem telas.

**Como ler:** RM = regra do motor. D = dúvida que mudava o cálculo, já decidida (seção 3). CB = caso de borda que vira teste. Cada regra cita a origem.

## 1. A equação

Para cada mês, a partir do mês de início:

```
Saldo final = Saldo anterior
            + Receitas do mês
            − Fixas do mês
            − Débitos do mês
            − Faturas do mês (soma de todos os cartões)
            − Restante das provisões do mês
            + Ajustes do mês (com sinal)
```

O saldo anterior do mês de início é o saldo inicial da conta. O de qualquer outro mês é o saldo final do mês anterior.

## 2. Regras decididas

### Valores e meses

| # | Regra | Origem |
| --- | --- | --- |
| RM1 | Todo valor é um número inteiro de centavos. Nenhuma conta usa decimais. A formatação em R$ só acontece na tela | Stack, regra 1 |
| RM2 | Um mês é uma competência "AAAA-MM", sem dia e sem fuso horário | Stack, regra 2; auditoria 9.4 |
| RM3 | Saldos nunca são gravados. O motor os calcula a partir do saldo inicial, dos lançamentos, das receitas, dos moldes e das provisões | Stack, regra 3; auditoria 9.1 |
| RM4 | O motor é uma função pura: recebe os dados e o intervalo de meses e devolve a projeção. Ele não lê banco nem relógio. O "mês atual" é um parâmetro | Stack, regra 4 |
| RM5 | O motor calcula pelo menos o mês de início e os 12 seguintes. Recorrentes sem fim são expandidos só até o último mês pedido | Planejamento, M1 |

### Encadeamento

| # | Regra | Origem |
| --- | --- | --- |
| RM6 | O saldo final de um mês é sempre o saldo anterior do mês seguinte, sem exceção e sem ação do usuário | Auditoria R1; planejamento, M1 |
| RM7 | Um mês sem nenhum lançamento existe e repete o saldo: o saldo final é igual ao saldo anterior | Planejamento, seção 8 (Mês) |
| RM8 | Mudar qualquer valor num mês muda os saldos de todos os meses seguintes, e só deles | Auditoria R11 |

### Formas de pagamento e mês de cada gasto

| # | Regra | Origem |
| --- | --- | --- |
| RM9 | Fixa e Débito contam no mês em que acontecem | Auditoria 4 (Débito × Cartão) |
| RM10 | Um gasto no cartão conta no **mês da fatura**, e não no mês da compra. O motor recebe o mês da fatura já definido. Sugerir "mês seguinte ao da compra" é tarefa da tela, não do motor | Auditoria 4; planejamento, M4 |
| RM11 | A fatura de um cartão num mês é a soma de tudo o que caiu nela: compras, parcelas e recorrentes daquele cartão. Ela é calculada, nunca digitada | Planejamento, seção 8 (Fatura) |
| RM12 | A situação (prevista, paga ou recebida) **não muda o saldo final**. Os dois tipos entram na conta. A situação só é usada no saldo realizado da conferência (RM42) | Planejamento, seção 8 (Situação) |
| RM13 | Estorno é um lançamento com valor negativo, marcado como estorno. Ele reduz o total do grupo e da fatura em que está | Auditoria 7; planejamento, M3 |

### Receitas

| # | Regra | Origem |
| --- | --- | --- |
| RM14 | Receitas do mês = salário + outras entradas + resgates + total PJ do mês | Auditoria R2 e R3 |
| RM15 | O total PJ do mês é a soma dos recebimentos PJ previstos para aquele mês, recebidos ou não | Auditoria R13; planejamento, M7 |
| RM16 | Aporte em investimento é uma despesa Fixa (categoria "Investimento"). Resgate é uma receita. O motor não tem bloco de investimentos | Auditoria 11.5; planejamento, seção 8 |

### Recorrentes

| # | Regra | Origem |
| --- | --- | --- |
| RM17 | Um recorrente gera uma ocorrência prevista em cada mês, do mês de início até o mês de fim, incluindo os dois. Sem mês de fim, gera até o último mês pedido (RM5) | Planejamento, M5 |
| RM18 | Uma mudança "só este mês" vale só para aquela ocorrência e é guardada como exceção | Planejamento, M5; stack, regra 6 |
| RM19 | Uma mudança "deste mês em diante" encerra o molde no mês anterior e cria um novo a partir daquele mês. Exceções de meses futuros continuam valendo | Planejamento, M5 (proposta, ver CB) |
| RM20 | Ocorrências já pagas nunca mudam quando o molde muda | Planejamento, M5 |
| RM21 | Encerrar um recorrente remove as ocorrências previstas a partir do mês de encerramento. As pagas continuam | Planejamento, M5 |
| RM22 | Um recorrente no cartão, como uma assinatura, entra na fatura daquele cartão. Os meses de início e de fim do molde já são meses de fatura (RM10) | Auditoria 3 (Cartão fixo ⊂ Cartão) |

### Parcelas

| # | Regra | Origem |
| --- | --- | --- |
| RM23 | Uma compra parcelada em N vezes gera N parcelas em meses de fatura seguidos, a partir do mês da primeira fatura | Planejamento, M6 |
| RM24 | Se o usuário informa o total, cada parcela vale total ÷ N arredondado para baixo, e a diferença de centavos vai para a **primeira** parcela. A soma das parcelas é sempre igual ao total | Planejamento, M6 |
| RM25 | Se o usuário informa o valor da parcela, o total é parcela × N, sem arredondamento | Planejamento, M6 |
| RM26 | Cada parcela sabe o próprio número e o total ("3/4") | Planejamento, M6; auditoria 9.11 |
| RM27 | Editar ou cancelar a compra afeta só as parcelas ainda não pagas | Planejamento, M6 |
| RM51 | **Editar um parcelamento** (P04). Parcelas pagas ou marcadas como "já no saldo inicial" não mudam de valor nem de mês. O novo número de parcelas N tem de ser pelo menos o número da **última parcela paga** (com 1, 2, 3 e 5 pagas, o mínimo é 5). Parcelas de antes do início do uso não estão no Plani (RM44): contam como pagas, não voltam, e N tem de ser pelo menos o número da primeira parcela que está no Plani. Diminuir apaga as não pagas acima de N; aumentar acrescenta parcelas nos meses seguintes ao da última, sem ligação com provisão. O valor vem pelo **total** ou pela **parcela**. Pelo total: o novo total menos o já pago é dividido entre as não pagas, com os centavos na primeira delas, como na RM24. Pela parcela: cada não paga recebe esse valor, e o total é o pago mais parcela × não pagas, como na RM25. Se só o número muda, o total se mantém. Total menor que o já pago é bloqueado; sem nenhuma não paga, o total tem de ser igual ao pago. Trocar o cartão só vale enquanto nenhuma parcela foi paga: leva as parcelas para a fatura do novo cartão, nos mesmos meses, e desfaz as ligações com provisões do cartão antigo. Com parcela paga, é bloqueado (cancelar e lançar de novo no outro cartão). Todas as parcelas passam a mostrar o novo N ("3/8"). **Mudar o mês da primeira fatura** também só vale enquanto nenhuma parcela foi paga nem está "já no saldo inicial": todas as parcelas andam juntas o mesmo número de meses e continuam em faturas seguidas, e as ligações com provisões são desfeitas (cada parcela abate da provisão do mês da sua fatura, RM46, e a camada de dados volta a sugerir as do novo mês). A primeira não pode cair antes do mês de início do uso (RM44); a camada de dados recusa | Item 2.2 do plano de 06/10/2026, aprovado pelo Reif; mudar o mês, pedido de 09/10/2026, aprovado pelo Reif |

### Provisões

| # | Regra | Origem |
| --- | --- | --- |
| RM28 | Restante da provisão = valor estimado − soma dos gastos abatidos dela. **Nunca fica menor que zero** | Planejamento, seção 8 e M8 |
| RM29 | Só o restante entra no saldo. O gasto real abatido entra pelo próprio grupo (Débito, Fixa ou fatura). Assim, o valor nunca é contado duas vezes | Planejamento, M8; auditoria 9.13 |
| RM30 | Provisão estourada (abatido maior que o estimado): restante zero, e o excesso aparece como aviso, sem erro. O gasto real continua inteiro no saldo | Mapa de telas, T25 |
| RM31 | O abatimento é uma ligação explícita entre um gasto e uma provisão, escolhida pelo usuário. O motor não adivinha: só soma o que está ligado. Sugerir qual provisão abater é tarefa da tela | Planejamento, seção 8 |
| RM32 | Uma provisão "repetir todo mês" se comporta como um recorrente: cada mês tem a própria provisão, com estimado e abatido próprios | Planejamento, M8 |

### Simulação

| # | Regra | Origem |
| --- | --- | --- |
| RM33 | A simulação nunca entra no saldo real. Ela é um **cenário com um ou mais gastos** hipotéticos (como digitar vários "e se" nas células da planilha). O motor calcula duas projeções, sem e com **todos os gastos ligados** do cenário, e a diferença mês a mês. Gasto desligado na tela não entra na conta | Planejamento, seção 8 e M10; cenário com vários gastos aprovado pelo Reif em 07/10/2026 |
| RM34 | Uma simulação parcelada segue as regras de parcelas (RM23 a RM25) | Planejamento, M10 |
| RM35 | Efetivar **um gasto** do cenário produz exatamente o lançamento ou a compra parcelada daquele gasto, e ele sai do cenário. A nova projeção real, com os gastos que continuam no cenário, tem que ficar igual à projeção "com" de antes | Planejamento, M10; 07/10/2026 |

### Ajustes e conferência

| # | Regra | Origem |
| --- | --- | --- |
| RM36 | Ajuste é um valor com sinal e motivo obrigatório. Positivo aumenta o saldo e negativo diminui. Ele fica num grupo próprio ("Ajustes") e nunca dentro de outro valor | Planejamento, M11; auditoria 9.6 |
| RM37 | A diferença de uma conferência é: saldo informado pelo banco − saldo realizado (RM42). Criar ajuste a partir dela preenche o valor com essa diferença | Planejamento, M11; mapa, P10 |

## 3. Decisões sobre as dúvidas (02/10/2026)

As sete dúvidas foram respondidas. Cada resposta virou uma regra (RM38 a RM46). Em duas delas (D2 e D6), a resposta foi diferente da recomendação. As consequências estão descritas abaixo.

| # | Dúvida | Decisão |
| --- | --- | --- |
| D1 | Sobra de provisão quando o mês acaba | **O restante zera** quando o mês vira passado |
| D2 | De qual provisão um gasto no cartão abate | **Da provisão do mês da compra**, mesmo que a fatura seja paga no mês seguinte. Ex.: mercado comprado no cartão em novembro abate da provisão de novembro e entra na fatura de dezembro |
| D3 | Estorno e provisão | **O estorno pode abater** da provisão, como valor negativo |
| D4 | Saldo esperado na conferência | **Saldo realizado:** saldo anterior + recebido − pago |
| D5 | Previsto num mês que já passou | **Continua contando, com aviso.** Nada muda sozinho |
| D6 | Saldo inicial | **Saldo de hoje.** Nos recorrentes e parcelas do primeiro uso, o app pergunta item a item se já saiu da conta neste mês |
| D7 | O que a "PROVISAO" cobre | **Reserva para imprevistos, lazer e compras esporádicas.** No MVP ela é a provisão geral: uma provisão comum sem categoria, que recebe os gastos sem provisão própria |

### Livre para gastar e saldo sem provisões (06 e 09/10/2026)

| # | Regra | Origem |
| --- | --- | --- |
| RM52 | **Livre para gastar hoje**, à vista (débito ou Pix): o **menor saldo final** entre o mês atual e o último mês do horizonte (o atual e os 11 seguintes), nunca menor que zero, junto com o **mês que limita**. Um gasto à vista hoje sai deste mês e diminui todos os saldos seguintes (RM8), então o limite é o mês mais apertado. No cartão, a compra só pesa a partir do mês da fatura, então o limite dela é igual ou maior; a tela mostra só o à vista, que é o mais prudente. As provisões já estão descontadas dos saldos (RM28). **Por dia**: o valor livre dividido pelos dias que faltam no mês, contando hoje, arredondado para baixo no centavo; os dias vêm de fora do motor (RM4). Se o horizonte começa depois do mês atual (uso que começa no futuro), conta a partir do mês de início. **Aperto**: se algum mês fica negativo, não há livre para gastar (zero) e o motor devolve o **primeiro** mês negativo e o valor, para o aviso E07. **Aperto leve**: o mês que limita sobra menos de **10% do que sai nele** (despesas, faturas e provisões) | Item 3.1 do plano de 06/10/2026, aprovado pelo Reif |
| RM53 | **Saldo sem provisões** ("Só o real" na Projeção): o saldo final de cada mês somado ao restante de todas as provisões, do mês de início até ele. É o saldo que haveria se as provisões não existissem: os gastos reais abatidos delas continuam no saldo (RM29, RM30), só o que ainda resta da estimativa sai. O saldo anterior segue a mesma conta, com o saldo sem provisões do mês anterior. Só serve para mostrar; o livre para gastar, os avisos de saldo negativo e a conferência continuam com as provisões | Pedido de 09/10/2026, aprovado pelo Reif |

### Regras que saem das decisões

| # | Regra | Decisão |
| --- | --- | --- |
| RM38 | Num mês **passado** (anterior ao mês atual), o restante de toda provisão é zero. Só os gastos reais contam. No mês atual e nos futuros vale a RM28. A sobra ("sobraram R$ X") é só informação | D1 |
| RM39 | Um gasto pode abater de uma provisão de **outro mês**. A ligação é explícita (RM31), e o motor soma o abatido na provisão ligada, qualquer que seja o mês do gasto. O gasto continua contando no próprio mês (no cartão, o da fatura) | D2 |
| RM40 | A tela sugere a provisão do **mês da compra**. No cartão, o mês da compra padrão é o mês anterior ao da fatura. Isso é regra de tela, não do motor | D2 |
| RM41 | Um estorno pode ser ligado a uma provisão. Ele entra no abatido com sinal negativo, e o restante volta a subir, limitado pelas RM28 e RM38 | D3 |
| RM42 | **Saldo realizado** de um mês = saldo final do mês anterior + receitas recebidas − despesas pagas + ajustes. Provisões e itens previstos ficam de fora. A diferença da conferência (RM37) usa o saldo realizado do mês conferido | D4 |
| RM43 | Itens previstos em meses passados continuam no cálculo do mês deles. O motor devolve a lista desses itens, para a tela mostrar o aviso e a conferência sugerir a revisão | D5 |
| RM44 | O **saldo inicial** é o saldo da conta no dia em que o uso começa. Ele é o saldo anterior do mês de início. No mês de início só entra o que ainda não saiu da conta | D6 |
| RM45 | Ocorrências de recorrentes (despesas e receitas), parcelas e lançamentos avulsos no mês de início podem ser marcados como **"já no saldo inicial"** (a importação do extrato marca o que o extrato já mostra no mês). Elas aparecem no mês, mas não entram em nenhum cálculo (saldo final, fatura, realizado). A marcação só existe no mês de início | D6 |
| RM46 | A provisão geral é uma provisão sem categoria. A sugestão de abatimento procura, no mês da compra e na mesma forma de pagamento, primeiro a provisão da mesma categoria do gasto, depois a de nome parecido com a descrição e por fim a geral, só se houver uma (com duas gerais, ninguém é escolhido sozinho). Provisões encerradas ficam de fora. A sugestão vem marcada e à vista; o usuário troca ou desfaz. Em compra parcelada, cada parcela abate da provisão do mês da sua fatura | D7; pedido de 06/10 (teto do mês no cartão) |

### Regras de 03/10/2026 (uso real)

| # | Regra | Origem |
| --- | --- | --- |
| RM47 | A provisão guarda onde o gasto vai sair: conta corrente ou um cartão. **No cartão, o mês da provisão é o mês da fatura**, como os lançamentos (RM10). Assim, "mercado de outubro no C6" fica na fatura de novembro, junto das compras que ela cobre, e o saldo continua igual ao da planilha. A forma só serve para exibir e sugerir; o cálculo não muda | Pedido de 03/10: provisões separadas das compras, dentro da fatura |
| RM48 | Uma provisão pode ser **encerrada** num mês antes de ele passar (ex.: fatura paga). Encerrada, a sobra deixa de contar no saldo, como na RM38 | Botão "Fatura paga" |
| RM49 | **Mês da fatura pela data da compra.** Com o dia de fechamento do cartão, compras até esse dia entram na fatura que fecha no mês; depois, na seguinte. A fatura é paga no mesmo mês do fechamento se o vencimento vem depois dele (fecha 9, vence 16), ou no mês seguinte se vem antes (fecha 28, vence 5). Sem fechamento cadastrado, vale a RM40 | Pedido de 03/10 (C6 fecha dia 9); item C1 do planejamento |
| RM50 | **No cartão, a situação é da fatura, não de cada compra.** A tela não marca compras, parcelas nem assinaturas do cartão uma a uma: a fatura inteira fica prevista ou paga ("Fatura paga" e "Reabrir"). Um gasto ou uma parcela que cai numa fatura já paga entra pago. O motor não muda: a fatura continua paga quando todos os itens dela estão pagos (RM11) | Pedido de 06/10: "a fatura é uma conta só" |

A RM47 é a forma de guardar a decisão D2: a provisão de mercado de novembro no cartão cobre as compras de novembro, que caem na fatura de dezembro. Ela é gravada no mês da fatura (dezembro), e a sugestão de abatimento procura a provisão do mesmo mês e do mesmo cartão do gasto.

### Consequências que valem registrar

- **D2 e D1 funcionam juntos.** Antes das compras, a provisão de novembro reserva o dinheiro em novembro, um mês antes da fatura. É uma projeção conservadora. Conforme as compras são abatidas, o restante de novembro cai e a fatura de dezembro sobe. Quando novembro acaba, a sobra zera (RM38) e o saldo volta a bater com o banco. Isso difere da leitura da auditoria (seção 4), em que uma provisão no bloco Cartão já ficava no mês da fatura. Vale a sua resposta.
- **Por isso, a provisão deixa de ter forma de pagamento no cálculo.** Ela pertence a um mês, e não a um grupo. Ver CB21. Pode continuar como informação na tela, mas o planejamento (M8) e o mapa de telas (P01, tipo Provisão) pedem "forma de pagamento": revisar na etapa de telas.
- **D6 muda o primeiro uso.** O passo T11.3 do mapa de telas precisa da pergunta "já saiu este mês?" em cada recorrente e parcela. Os casos de ouro continuam valendo: começar em jul/26 com o saldo do dia 1, quando nada do mês saiu ainda, é o mesmo que a planilha.
- **D7, ponto de atenção.** Pela RM38, a sobra da provisão geral também zera todo mês. Se você quiser uma reserva que **acumula** de um mês para o outro, como um cofrinho, isso é outro conceito, mais próximo de investimento (v2). Fica registrado como possível pedido do beta.

## 4. Casos de borda (viram testes)

Além dos casos de ouro (os meses de jul/26 a mar/27 da planilha, com os saldos esperados), estes casos precisam de teste próprio. Cada um cita a regra que testa.

| # | Caso | Resultado esperado |
| --- | --- | --- |
| CB1 | Mês sem nenhum lançamento | Saldo final = saldo anterior (RM7) |
| CB2 | R$ 100,00 em 3 parcelas | 33,34 + 33,33 + 33,33. Soma = 100,00 (RM24) |
| CB3 | R$ 0,02 em 3 parcelas | 0,02 + 0,00 + 0,00. Soma = 0,02. A tela deve impedir esse caso, mas o motor não pode quebrar |
| CB4 | Parcelamento cancelado com 2 de 4 parcelas pagas | Somem as parcelas 3/4 e 4/4. As pagas continuam (RM27) |
| CB5 | Recorrente encerrado em dez/26 | Aparece até nov/26 e some de dez/26 em diante (RM21) |
| CB6 | Recorrente com mudança "só este mês" em nov/26 e depois "deste mês em diante" em out/26 | Out/26 em diante com o novo valor. Nov/26 mantém a exceção (RM19) |
| CB7 | Provisão de R$ 800 com R$ 950 abatidos | Restante zero, aviso de R$ 150 a mais. O saldo desconta os R$ 950 reais (RM30) |
| CB8 | Provisão de R$ 800 com R$ 650 abatidos, vista com o mês atual igual a ela e depois com o mês atual seguinte | No próprio mês, desconta R$ 150 de restante. Depois que o mês passa, o restante é zero e o saldo final do mês sobe R$ 150 (RM38) |
| CB9 | Provisão de R$ 800, R$ 200 abatidos e estorno de R$ 50 ligado a ela | Abatido R$ 150, restante R$ 650 (RM41) |
| CB10 | Estorno maior que as compras da fatura | Fatura negativa, que aumenta o saldo do mês. Aceito sem erro |
| CB11 | Mudança num lançamento de um mês passado | Todos os saldos seguintes mudam (RM8), inclusive de meses já conferidos |
| CB12 | Simulação de R$ 1.200 em 4x, efetivada | A projeção real depois de efetivar é igual à projeção "com a compra" de antes (RM35) |
| CB13 | Compra parcelada cuja última parcela cai além do horizonte pedido | O motor não quebra e mostra só as parcelas dentro do intervalo |
| CB14 | Ajuste de −5,95 em set/26 com motivo | Saldo final de set/26 cai R$ 5,95 (reproduz EZ12 da auditoria) |
| CB15 | Valores grandes (ex.: R$ 10 milhões somados ao longo de 24 meses) | Nenhuma perda de precisão (RM1) |
| CB16 | Mercado de R$ 300 no cartão comprado em nov, fatura em dez, ligado à provisão de nov de R$ 800 | Nov: restante R$ 500. Dez: fatura com +R$ 300. Total descontado nos dois meses: R$ 800 (RM39) |
| CB17 | Igual ao CB16, depois que novembro passa | Nov: restante zero. Dez: fatura com R$ 300. Total: R$ 300 (RM38 e RM39) |
| CB18 | Conferência no meio do mês com uma conta paga, uma prevista e uma provisão | O saldo realizado desconta só a paga (RM42) |
| CB19 | Recebimento PJ previsto em set, não recebido, vendo com o mês atual em out | Continua na receita de set e aparece na lista de previstos em meses passados (RM43) |
| CB20 | Início em 15/out com luz e parcela 2/4 marcadas como "já no saldo inicial" | Nenhuma das duas entra em out. A parcela 3/4 entra normalmente em nov (RM45) |
| CB21 | Provisão de mercado de nov com um gasto no débito e outro no cartão, ambos de nov | Os dois abatem da mesma provisão. O de débito conta em nov e o de cartão na fatura de dez (RM39) |
| CB22 | Lazer sem provisão própria no mês, com provisão geral existente | A sugestão aponta a provisão geral (RM46) |
| CB23 | Cartão que fecha dia 9 (vencimento depois): compras em 5/out e 9/out; outra em 10/out | Fatura de outubro para as duas primeiras; novembro para a terceira (RM49) |
| CB24 | Cartão que fecha dia 28 e vence dia 5: compras em 20/out e 29/out | Faturas de novembro e de dezembro (RM49) |
| CB25 | Compras em dezembro com virada de ano | Faturas de janeiro e fevereiro do ano seguinte (RM49) |
| CB26 | Provisão de R$ 600 no cartão | Aparece com a forma do cartão, não entra no total da fatura e o saldo é o mesmo de uma provisão sem forma (RM47) |
| CB27 | Provisão de R$ 600 com R$ 250 gastos, encerrada num mês futuro | Restante zero, sobra R$ 350; o saldo desconta só os R$ 250 (RM48) |
| CB28 | Provisões "Mercado" (categoria Mercado) e "Teto do cartão" (sem categoria); gastos "Compras" na categoria Mercado, "Mercado Beppler" e "Farmácia" | Mercado, Mercado e Teto do cartão. Sem a geral, "Farmácia" não abate (RM46) |
| CB29 | Duas provisões gerais no mesmo mês; uma delas encerrada | Com as duas abertas, nenhuma é escolhida; com uma encerrada, vale a outra (RM46) |
| CB30 | 10x de R$ 100,00 com as parcelas 1 a 3 pagas; novo total R$ 1.300,00 | Pagas somam R$ 300,00; os R$ 1.000,00 restantes vão para as 7 não pagas: R$ 142,90 na 4ª e R$ 142,85 nas outras 6. Soma = R$ 1.300,00 (RM51) |
| CB31 | 6x de R$ 100,00 com as parcelas 1 e 3 pagas (fora de ordem); novo total R$ 800,00 | 1/6 e 3/6 continuam R$ 100,00; 2/6, 4/6, 5/6 e 6/6 passam a R$ 150,00 (RM51) |
| CB32 | 6x de R$ 100,00 com 1 e 2 pagas; passa para 8x, total mantido | Os R$ 400,00 restantes vão para as 6 não pagas: R$ 66,70 na 3ª e R$ 66,66 nas outras. 7/8 e 8/8 entram nos dois meses seguintes ao da 6ª. Todas mostram "/8" (RM51) |
| CB33 | 10x com as parcelas 1 a 4 pagas: novo número 3; novo número 4 com total igual ao pago; novo número 4 com R$ 50,00 a mais | 3: bloqueado (já há 4 pagas). 4 com o total pago: somem as parcelas 5 a 10. 4 com R$ 50,00 a mais: bloqueado, porque não sobra parcela para a diferença (RM51) |
| CB34 | 10x com as parcelas 1, 2, 3 e 5 pagas; novo número 4 | Bloqueado: a parcela 5 já foi paga, o mínimo é 5 (RM51) |
| CB35 | 5x de R$ 100,00 com 2 pagas; nova parcela de R$ 99,99 | As 3 não pagas passam a R$ 99,99; total R$ 499,97, sem arredondar (RM51, RM25) |
| CB36 | Compra no cartão A com parcelas ligadas a provisões do A; passa para o cartão B. A mesma troca com uma parcela paga. Total menor que o já pago | Sem parcela paga: mesmos meses, agora na fatura do B, sem as ligações com provisões do A. Com parcela paga: bloqueado. Total menor que o já pago: bloqueado (RM51) |
| CB37 | 10x de R$ 100,00 que começou antes do uso: só as parcelas 5 a 10 estão no Plani; passa para 12x, total mantido; depois, para 4x | 12x: as parcelas 1 a 4 não voltam; os R$ 600,00 se dividem entre a 5ª e a 12ª (R$ 75,00 cada), e 11/12 e 12/12 entram nos meses seguintes. 4x: bloqueado, o mínimo é 5 (RM51, RM44) |
| CB38 | Saldos finais de out a set: 1.200, 800, 1.500, 900, 600, 300, 700… (o resto acima de 300) | Livre para gastar R$ 300,00, limitado por março (RM52) |
| CB39 | Fevereiro fecha em −R$ 340,00 e março em −R$ 120,00 | Livre zero; aviso "fevereiro fica negativo em R$ 340,00", o primeiro mês negativo (RM52) |
| CB40 | Livre R$ 300,00 no dia 6/10 (faltam 26 dias, contando hoje); e no dia 31/10 (falta 1) | R$ 11,53 por dia (30000 ÷ 26, arredondado para baixo); no dia 31, R$ 300,00 (RM52) |
| CB41 | Mês que limita sobra R$ 150,00 com R$ 2.000,00 de saídas; e sobra R$ 300,00 com as mesmas saídas | 7,5%: aperto leve ("sobram só R$ 150,00"). 15%: sem aviso (RM52) |
| CB42 | Uso que começa em dezembro, vendo em outubro | O horizonte começa em dezembro; nenhum mês antes do início entra na conta (RM52, RM44) |
| CB43 | Cenário com três gastos: R$ 400,00 no débito em out, R$ 350,00 no cartão em nov e R$ 1.200,00 em 4x no cartão a partir de dez | A diferença de cada mês é a soma das diferenças de cada gasto simulado sozinho; desligar um tira exatamente o efeito dele (RM33) |
| CB44 | Cenário com dois gastos; efetivar um deles | A nova projeção real, com o outro gasto ainda simulado, é igual à projeção "com" de antes (RM35) |
| CB45 | 3x de R$ 100,00 no cartão A, de nov/26 a jan/27, com a 1ª ligada a uma provisão; primeira fatura passa para out/26. A mesma mudança com a 1ª paga | Sem parcela paga: out, nov e dez, valores iguais, sem ligação com provisão. Com a 1ª paga: bloqueado (RM51) |
| CB46 | Saldo inicial R$ 1.000,00; out com provisão de R$ 500,00 e R$ 200,00 abatidos; nov com provisão de R$ 300,00 sem gastos; dez sem provisão | Saldos finais com provisões: 500, 200, 200 (os R$ 200,00 abatidos já saíram pelo próprio gasto). Sem provisões: 800, 800, 800 (RM53) |
| CB47 | Saldo inicial R$ 1.000,00 em out; mercado de R$ 300,00 pago e salário de R$ 5.000,00 recebido em out, os dois "já no saldo inicial"; reserva de mercado de R$ 500,00 por mês | Os dois aparecem em out sem contar: out fecha em 500 (só a reserva sai), o realizado fica em 1.000; nov fecha em 5.000 (RM45, importação do extrato) |

## 5. Próximos passos

- [x] Responder D1 a D7
- [x] Ligação com o PJ (auditoria 9.2): por decisão sua, os casos de ouro usam o valor de PJ exibido na planilha, que está correto
- [x] Extrair os casos de ouro de jul/26 a mar/27 para `privado/casos-de-ouro.json`, fora do git (`scripts/extrair-casos-de-ouro.py`)
- [x] Escrever o motor (`src/motor/`) e os testes: os 9 meses da planilha batem centavo a centavo, e todos os casos CB1 a CB22 têm teste (CB23 a CB29 vieram depois, também com teste)
- [ ] Editar um parcelamento (M6): hoje o motor só cancela. A edição fica para quando a tela do P04 for desenhada

## 6. Notas da implementação

- **Casos de ouro.** A planilha tem 290 lançamentos nos 9 meses. Os totais de Fixas, Débito, Cartão e o saldo final de cada mês batem com os do motor. O −5,95 de set/26 (auditoria 9.6) vira um ajuste com motivo. A situação vem da cor da fonte: vermelho é pago, verde é estorno pago e preto é previsto. Set/26 ainda tem 7 itens previstos, um exemplo real da D5.
- **Nada antes do mês de início.** Um item num mês anterior ao início é recusado. Uma compra parcelada que começou antes entra só com as parcelas a partir do mês de início, e a parcela do mês de início pode ser "já no saldo inicial" (CB20). O histórico de ago e set/26 (S1) vai precisar de um lugar próprio, fora do cálculo.
- **Recorrente pago tem o valor congelado.** Marcar uma ocorrência como paga grava o valor dela numa exceção (`marcarOcorrencia`). É isso que garante a RM20.
- **Erros de dados.** Dados que quebram uma regra (mês inválido, valor com fração de centavo, ajuste sem motivo, ligação com provisão inexistente) geram `ErroDadosMotor`. A camada de dados deve impedir que cheguem ao motor.

