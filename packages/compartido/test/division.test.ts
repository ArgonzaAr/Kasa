import { describe, expect, it } from "vitest";
import {
  SIN_DIVIDIR, avisoPagoDeMas, borradorDeDivision, borradorLiquidacion, calcularPartes, cambiarParticipante, confirmacionBorrarGasto,
  confirmacionBorrarLiquidacion, deudaEntre, detallePartes, divisionParaGuardar, divisionPropuesta, listaNombres, ordenarSaldos,
  personasParaPagar, puedeVerSaldos, resumenDivision, textoDividido, textoLiquidacion, textoSaldo, textoSumaPorcentajes,
  validarDivision, validarLiquidacion, type BorradorDivision, type Liquidacion, type Saldo,
} from "../src/dominio";

// Los mismos ids que la prueba pgTAP 12_dividir_y_liquidar, para comparar con la base.
const ANA = "11111111-1111-1111-1111-111111111111";
const LUIS = "22222222-2222-2222-2222-222222222222";
const BETO = "44444444-4444-4444-4444-444444444444";
const personas = new Map([[ANA, { nombre: "Ana" }], [LUIS, { nombre: "Luis" }], [BETO, { nombre: "Beto" }]]);

const iguales = (...usuarios: string[]): BorradorDivision => ({ forma: "iguales", usuarios, porcentajes: {} });
const porcentaje = (p: Record<string, number>): BorradorDivision => ({
  forma: "porcentaje", usuarios: Object.keys(p), porcentajes: Object.fromEntries(Object.entries(p).map(([u, n]) => [u, String(n)])),
});

describe("calcularPartes (RN-09), igual que privado.calcular_division", () => {
  it("$1,000 entre 3: el centavo extra va a quien pagó", () => {
    expect(calcularPartes(100000, ANA, iguales(ANA, LUIS, BETO))?.map((p) => p.parteCentavos)).toEqual([33334, 33333, 33333]);
    expect(calcularPartes(100000, LUIS, iguales(ANA, LUIS, BETO))?.map((p) => p.parteCentavos)).toEqual([33333, 33334, 33333]);
  });
  it("por porcentaje, cada parte hacia abajo y lo que sobra a quien pagó", () => {
    const partes = calcularPartes(9999, LUIS, porcentaje({ [LUIS]: 50, [ANA]: 30, [BETO]: 20 }));
    expect(partes).toEqual([
      { usuarioId: LUIS, parteCentavos: 5001, porcentaje: 50 },
      { usuarioId: ANA, parteCentavos: 2999, porcentaje: 30 },
      { usuarioId: BETO, parteCentavos: 1999, porcentaje: 20 },
    ]);
    expect(partes?.reduce((t, p) => t + p.parteCentavos, 0)).toBe(9999);
  });
  it("si quien pagó no participa, el sobrante va al de id menor", () => {
    expect(calcularPartes(100, ANA, iguales(BETO, LUIS))?.map((p) => p.parteCentavos)).toEqual([50, 50]);
    expect(calcularPartes(101, ANA, iguales(BETO, LUIS))?.map((p) => p.parteCentavos)).toEqual([50, 51]);
  });
  it("siempre suma el total", () => {
    for (const monto of [1, 2, 7, 99, 100001, 999999999]) {
      for (const b of [iguales(ANA, LUIS, BETO), porcentaje({ [ANA]: 33, [LUIS]: 33, [BETO]: 34 })]) {
        expect(calcularPartes(monto, BETO, b)?.reduce((t, p) => t + p.parteCentavos, 0)).toBe(monto);
      }
    }
  });
  it("sin dividir o con una división inválida no hay partes", () => {
    expect(calcularPartes(1000, ANA, SIN_DIVIDIR)).toBeNull();
    expect(calcularPartes(1000, ANA, iguales(ANA))).toBeNull();
    expect(calcularPartes(1000, ANA, porcentaje({ [ANA]: 50, [LUIS]: 40 }))).toBeNull();
  });
});

describe("validar la división", () => {
  it("dos personas o más, y porcentajes enteros que suman 100", () => {
    expect(validarDivision(SIN_DIVIDIR)).toBeNull();
    expect(validarDivision(iguales(ANA))).toBe("Elige al menos a dos personas para dividir.");
    expect(validarDivision(porcentaje({ [ANA]: 50, [LUIS]: 40 }))).toBe("Los porcentajes deben sumar 100 %. Faltan 10 %.");
    expect(validarDivision({ forma: "porcentaje", usuarios: [ANA, LUIS], porcentajes: { [ANA]: "50.5", [LUIS]: "49.5" } }))
      .toBe("Escribe el porcentaje de cada persona con un número entero de 1 a 100.");
    expect(validarDivision(porcentaje({ [ANA]: 0, [LUIS]: 100 }))).not.toBeNull();
    expect(validarDivision(porcentaje({ [ANA]: 50, [LUIS]: 50 }))).toBeNull();
  });
  it("la suma se dice con palabras", () => {
    expect(textoSumaPorcentajes(porcentaje({ [ANA]: 50, [LUIS]: 50 }))).toBe("Suma 100 %");
    expect(textoSumaPorcentajes(porcentaje({ [ANA]: 50, [LUIS]: 30 }))).toBe("Faltan 20 %");
    expect(textoSumaPorcentajes(porcentaje({ [ANA]: 70, [LUIS]: 40 }))).toBe("Sobran 10 %");
    expect(textoSumaPorcentajes({ forma: "porcentaje", usuarios: [ANA, LUIS], porcentajes: { [ANA]: "60" } })).toBe("Faltan 40 %");
  });
});

describe("guardar y editar", () => {
  it("lo que recibe guardar_gasto", () => {
    expect(divisionParaGuardar(SIN_DIVIDIR)).toEqual({ forma: "ninguna" });
    expect(divisionParaGuardar(iguales(ANA, LUIS))).toEqual({ forma: "iguales", usuarios: [ANA, LUIS] });
    expect(divisionParaGuardar(porcentaje({ [ANA]: 60, [LUIS]: 40 })))
      .toEqual({ forma: "porcentaje", partes: [{ usuario: ANA, porcentaje: 60 }, { usuario: LUIS, porcentaje: 40 }] });
  });
  it("de las partes guardadas al formulario", () => {
    expect(borradorDeDivision([])).toEqual(SIN_DIVIDIR);
    expect(borradorDeDivision([{ usuarioId: ANA, parteCentavos: 50, porcentaje: null }, { usuarioId: LUIS, parteCentavos: 50, porcentaje: null }]))
      .toEqual(iguales(ANA, LUIS));
    expect(borradorDeDivision([{ usuarioId: ANA, parteCentavos: 60, porcentaje: 60 }, { usuarioId: LUIS, parteCentavos: 40, porcentaje: 40 }]))
      .toEqual(porcentaje({ [ANA]: 60, [LUIS]: 40 }));
  });
  it("quitar y poner participantes respeta el orden de la familia", () => {
    const orden = [ANA, LUIS, BETO];
    const b = cambiarParticipante(porcentaje({ [ANA]: 50, [LUIS]: 50 }), BETO, true, orden);
    expect(b.usuarios).toEqual([ANA, LUIS, BETO]);
    expect(cambiarParticipante(b, ANA, false, orden)).toEqual({ forma: "porcentaje", usuarios: [LUIS, BETO], porcentajes: { [LUIS]: "50" } });
  });
});

describe("divisionPropuesta (RF-37)", () => {
  const adultos = [ANA, LUIS, BETO];
  it("propone la última forma con los mismos participantes", () => {
    expect(divisionPropuesta({ forma: "iguales", partes: [{ usuario: ANA }, { usuario: LUIS }] }, adultos)).toEqual(iguales(ANA, LUIS));
    expect(divisionPropuesta({ forma: "porcentaje", partes: [{ usuario: ANA, porcentaje: 70 }, { usuario: LUIS, porcentaje: 30 }] }, adultos))
      .toEqual(porcentaje({ [ANA]: 70, [LUIS]: 30 }));
  });
  it("no dividir también se recuerda, y sin nada guardado no se divide", () => {
    expect(divisionPropuesta({ forma: "ninguna", partes: [] }, adultos)).toEqual(SIN_DIVIDIR);
    expect(divisionPropuesta(null, adultos)).toEqual(SIN_DIVIDIR);
    expect(divisionPropuesta("basura", adultos)).toEqual(SIN_DIVIDIR);
  });
  it("quita a quien ya no es adulto de la familia", () => {
    expect(divisionPropuesta({ forma: "iguales", partes: [{ usuario: ANA }, { usuario: LUIS }, { usuario: "fuera" }] }, adultos)).toEqual(iguales(ANA, LUIS));
    expect(divisionPropuesta({ forma: "iguales", partes: [{ usuario: ANA }, { usuario: "fuera" }] }, adultos)).toEqual(SIN_DIVIDIR);
    expect(divisionPropuesta({ forma: "porcentaje", partes: [{ usuario: ANA, porcentaje: 50 }, { usuario: LUIS, porcentaje: 25 }, { usuario: "fuera", porcentaje: 25 }] }, adultos))
      .toEqual(iguales(ANA, LUIS));
  });
});

describe("textos de la división", () => {
  it("resumen sin abrir Más opciones", () => {
    expect(resumenDivision(SIN_DIVIDIR, ANA, personas)).toBeNull();
    expect(resumenDivision(iguales(ANA, LUIS), ANA, personas)).toBe("Se divide entre tú y Luis, partes iguales");
    expect(resumenDivision(porcentaje({ [ANA]: 50, [LUIS]: 30, [BETO]: 20 }), LUIS, personas)).toBe("Se divide entre Ana (50 %), tú (30 %) y Beto (20 %)");
  });
  it("listas, filas y confirmación", () => {
    expect(listaNombres(["Ana"])).toBe("Ana");
    expect(listaNombres(["Ana", "Luis", "Beto"])).toBe("Ana, Luis y Beto");
    expect(textoDividido(3)).toBe("Dividido entre 3");
    expect(confirmacionBorrarGasto([], ANA, personas)).toBe("¿Borrar este gasto? No se puede deshacer.");
    expect(confirmacionBorrarGasto([{ usuarioId: ANA, parteCentavos: 1, porcentaje: null }, { usuarioId: LUIS, parteCentavos: 1, porcentaje: null }], LUIS, personas))
      .toBe("¿Borrar este gasto? Está dividido entre Ana y tú. Al borrarlo se recalculan los saldos. No se puede deshacer.");
  });
  it("detalle de las partes desde mi punto de vista", () => {
    const partes = [{ usuarioId: ANA, parteCentavos: 33334, porcentaje: null }, { usuarioId: LUIS, parteCentavos: 33333, porcentaje: null },
      { usuarioId: BETO, parteCentavos: 33333, porcentaje: null }];
    expect(detallePartes({ partes, pagoId: ANA, yo: LUIS, personas }).map((p) => [p.nombre, p.monto, p.nota])).toEqual([
      ["Ana", "$333.34", "Su parte. Pagó"],
      ["Tú", "$333.33", "Tu parte. Le debes a Ana"],
      ["Beto", "$333.33", "Su parte. Le debe a Ana"],
    ]);
    expect(detallePartes({ partes, pagoId: ANA, yo: ANA, personas })[1]?.nota).toBe("Su parte. Te debe");
  });
});

describe("saldos (RF-38)", () => {
  const saldos: Saldo[] = [
    { debeId: BETO, acreedorId: LUIS, montoCentavos: 90000 },
    { debeId: ANA, acreedorId: LUIS, montoCentavos: 20000 },
  ];
  it("se dicen desde el punto de vista de quien mira", () => {
    expect(textoSaldo(saldos[1]!, BETO, personas)).toBe("Ana le debe $200.00 a Luis");
    expect(textoSaldo(saldos[1]!, ANA, personas)).toBe("Le debes $200.00 a Luis");
    expect(textoSaldo(saldos[1]!, LUIS, personas)).toBe("Ana te debe $200.00");
  });
  it("los míos primero, luego del más grande al más chico", () => {
    expect(ordenarSaldos(saldos, ANA).map((s) => s.debeId)).toEqual([ANA, BETO]);
    expect(ordenarSaldos(saldos, LUIS).map((s) => s.debeId)).toEqual([BETO, ANA]);
  });
  it("deuda entre dos, con signo", () => {
    expect(deudaEntre(saldos, ANA, LUIS)).toBe(20000);
    expect(deudaEntre(saldos, LUIS, ANA)).toBe(-20000);
    expect(deudaEntre(saldos, ANA, BETO)).toBe(0);
  });
  it("solo los adultos los ven", () => {
    expect(puedeVerSaldos("miembro")).toBe(true);
    expect(puedeVerSaldos("menor")).toBe(false);
  });
});

describe("liquidar (RF-39)", () => {
  const saldos: Saldo[] = [{ debeId: ANA, acreedorId: LUIS, montoCentavos: 20000 }];
  it("desde Registrar pago viene lleno con el saldo completo", () => {
    expect(borradorLiquidacion({ yo: ANA, hoy: "2026-12-21", saldo: saldos[0] })).toEqual({ pagaId: ANA, recibeId: LUIS, monto: "200.00", fecha: "2026-12-21" });
    expect(borradorLiquidacion({ yo: ANA, hoy: "2026-12-21" })).toEqual({ pagaId: ANA, recibeId: "", monto: "", fecha: "2026-12-21" });
  });
  it("avisa antes de pagar de más", () => {
    const b = { pagaId: ANA, recibeId: LUIS, monto: "250", fecha: "2026-12-21" };
    expect(avisoPagoDeMas({ saldos, borrador: b, yo: ANA, personas })).toBe("Con esto, Luis te deberá $50.00.");
    expect(avisoPagoDeMas({ saldos, borrador: b, yo: LUIS, personas })).toBe("Con esto, le deberás $50.00 a Ana.");
    expect(avisoPagoDeMas({ saldos, borrador: { ...b, monto: "200" }, yo: ANA, personas })).toBeNull();
    expect(avisoPagoDeMas({ saldos, borrador: { ...b, pagaId: BETO, monto: "10" }, yo: ANA, personas })).toBe("Con esto, Luis le deberá $10.00 a Beto.");
  });
  it("valida el formulario en español", () => {
    const hoy = "2026-12-21";
    const b = { pagaId: ANA, recibeId: LUIS, monto: "200", fecha: hoy };
    expect(validarLiquidacion(b, hoy)).toBeNull();
    expect(validarLiquidacion({ ...b, recibeId: ANA }, hoy)).toBe("Quien paga y quien recibe deben ser personas distintas.");
    expect(validarLiquidacion({ ...b, recibeId: "" }, hoy)).toBe("Elige a quién le pagó.");
    expect(validarLiquidacion({ ...b, monto: "0" }, hoy)).toBe("El monto debe ser mayor a cero.");
    expect(validarLiquidacion({ ...b, monto: "10000000" }, hoy)).toBe("El monto más grande que se puede registrar es $9,999,999.99.");
    expect(validarLiquidacion({ ...b, fecha: "2026-12-22" }, hoy)).toBe("La fecha no puede ser futura.");
  });
  it("historial y confirmación de borrar", () => {
    const l: Liquidacion = { id: "x", pagaId: ANA, recibeId: LUIS, montoCentavos: 20000, moneda: "MXN", fecha: "2026-12-21", creadoPor: ANA, creadoEn: new Date() };
    expect(textoLiquidacion(l, BETO, personas)).toBe("Ana le pagó $200.00 a Luis");
    expect(textoLiquidacion(l, ANA, personas)).toBe("Le pagaste $200.00 a Luis");
    expect(textoLiquidacion(l, LUIS, personas)).toBe("Ana te pagó $200.00");
    expect(confirmacionBorrarLiquidacion(l, [], BETO, personas)).toBe("¿Borrar este pago? Ana le pagó $200.00 a Luis. Con eso, Ana le debe $200.00 a Luis. No se puede deshacer.");
    expect(confirmacionBorrarLiquidacion(l, [{ debeId: LUIS, acreedorId: ANA, montoCentavos: 20000 }], ANA, personas))
      .toBe("¿Borrar este pago? Le pagaste $200.00 a Luis. Con eso, quedan a mano. No se puede deshacer.");
  });
  it("a quién se ofrece: adultos y quien ya salió con saldo", () => {
    const fuera = "99999999-9999-9999-9999-999999999999";
    const conFuera = new Map([...personas, [fuera, { nombre: "Carla" }]]);
    expect(personasParaPagar([ANA, LUIS], [{ debeId: fuera, acreedorId: ANA, montoCentavos: 1 }], conFuera, ANA).map((p) => p.nombre))
      .toEqual(["Tú", "Carla", "Luis"]);
  });
});
