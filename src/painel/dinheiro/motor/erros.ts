/** Dados que o motor não consegue calcular sem quebrar uma regra. A camada de dados deve impedir que cheguem aqui. */
export class ErroDadosMotor extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = "ErroDadosMotor";
  }
}
