type DecimalInput = Decimal | number | string;

function toNumber(value: DecimalInput) {
  return value instanceof Decimal ? value.toNumber() : Number(value);
}

export default class Decimal {
  private readonly value: number;

  constructor(value: DecimalInput) {
    this.value = toNumber(value);
  }

  abs() {
    return new Decimal(Math.abs(this.value));
  }

  add(value: DecimalInput) {
    return new Decimal(this.value + toNumber(value));
  }

  div(value: DecimalInput) {
    return new Decimal(this.value / toNumber(value));
  }

  isint() {
    return Number.isInteger(this.value);
  }

  log(base: DecimalInput) {
    return new Decimal(Math.log(this.value) / Math.log(toNumber(base)));
  }

  lt(value: DecimalInput) {
    return this.value < toNumber(value);
  }

  lte(value: DecimalInput) {
    return this.value <= toNumber(value);
  }

  mod(value: DecimalInput) {
    return new Decimal(this.value % toNumber(value));
  }

  mul(value: DecimalInput) {
    return new Decimal(this.value * toNumber(value));
  }

  pow(value: DecimalInput) {
    return new Decimal(this.value ** toNumber(value));
  }

  sub(value: DecimalInput) {
    return new Decimal(this.value - toNumber(value));
  }

  toNumber() {
    return this.value;
  }
}
