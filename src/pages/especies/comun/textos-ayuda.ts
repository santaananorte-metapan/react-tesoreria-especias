import type { TextoAyuda } from "./ayuda";

// Textos del botón «¿Cómo funciona?» de cada pantalla (Catálogos y Compras tienen los suyos junto a la pantalla).

export const AYUDA_HOJA: TextoAyuda = {
  titulo: "Hoja de cuadre",
  intro: "Aquí se registra, por distrito, mes y especie, lo que se vendió (realizadas) y lo que se anuló (nulas). Cada fila se guarda sola al salir de ella.",
  puntos: [
    ["Distrito, Mes y pestañas", "Elija el distrito y el mes; cada pestaña es una especie que maneja el distrito (se configuran en Catálogos → 2. Especies por distrito)."],
    ["Tipo", "Realizada (vendida) o Nula (anulada, dañada o perdida)."],
    ["Serie, Del y Al", "Tramo de números. Escriba el Al y presione Enter: la fila siguiente se propone sola continuando desde el número siguiente, como =anterior+1."],
    ["Nulas", "Como la columna de anuladas del Excel: en una fila Realizada escriba Del y Al de todo lo usado, presione Tab y anote las nulas de ese tramo (sueltas o rangos: 33700, 33750-33751). Al presionar Enter el tramo se separa solo en realizadas y nulas, la venta no cuenta las nulas y abajo se propone el siguiente tramo."],
    ["Cantidad", "Se calcula sola: Al − Del + 1."],
    ["Caja / receptor", "Quién tenía esos números. Si lo deja en «automático», el sistema lo busca según las entregas."],
    ["Fecha", "Día del movimiento; viene propuesta y se puede cambiar dentro del mes."],
    ["Venta y Descargo", "Se calculan con la tarifa vigente en esa fecha: venta = lo cobrado; descargo = el costo que sale del inventario."],
    ["Nota", "Comentario libre de la fila."],
    ["Punto de color a la izquierda", "Verde: guardada. Gris: guardando. Blanco: incompleta (borrador, no afecta el inventario). Rojo: rechazada; pase el cursor para ver por qué."],
    ["Teclado", "Escribir sobre una celda la edita, Enter baja, Tab avanza, Ctrl+C / Ctrl+V copia y pega bloques (también desde Excel), Ctrl+Z deshace y Ctrl+Supr elimina la fila."],
    ["Eliminar una fila", "Clic derecho sobre la fila → «Eliminar fila» (o Ctrl+Supr). Si selecciona varias filas, se eliminan todas. Ctrl+Z la recupera."],
    ["Cuadre del mes", "Panel derecho: saldo anterior + ingresos − realizadas − nulas − traslados = saldo a nueva cuenta. «Cuadra» cuando todo encaja con el inventario."],
    ["Siguiente disponible", "Primer número que queda por usar en cada serie."],
    ["Cuadre rápido por nulas", "Si solo sabe el primer y el último número usados y cuáles salieron nulos, escríbalos ahí y se generan todas las filas."],
    ["Mes cerrado", "Si el mes ya se cerró, la hoja queda en solo lectura."],
  ],
};

export const AYUDA_ENTREGAS: TextoAyuda = {
  titulo: "Entregas a cajas y receptores",
  intro: "La bodega del distrito entrega especies a cada caja o receptor, y las cajas pueden devolverlas. Cada fila se guarda sola y genera el acta.",
  puntos: [
    ["Distrito y Mes", "Mes de trabajo. Solo se registra en meses abiertos."],
    ["Fecha", "Día de la entrega o devolución."],
    ["Movimiento", "Entrega (de bodega a la caja) o Devolución (de la caja a bodega)."],
    ["Caja / receptor", "Quién recibe (o quién devuelve). Se crean en Cajas y receptores."],
    ["Especie", "Al elegirla se propone el primer número disponible en bodega, o el que sigue a la última entrega de esa especie."],
    ["Serie, Del y Al", "Tramo que se entrega. Los números deben estar en la bodega (en una devolución, en la caja)."],
    ["Cantidad", "Se calcula sola: Al − Del + 1."],
    ["Acta", "Todas las entregas del mismo día a la misma caja forman una acta, numerada sola. Haga clic en el número para verla e imprimirla."],
    ["Actas del mes", "Panel derecho: todas las actas del mes; «impresa» indica que ya se imprimió."],
    ["Existencias en bodega", "Lo que queda en la bodega del distrito, por especie y serie."],
    ["Teclado", "Igual que la Hoja de cuadre: Enter baja, Tab avanza, Ctrl+V pega desde Excel. Para eliminar una fila: clic derecho → «Eliminar fila» (o Ctrl+Supr)."],
  ],
};

export const AYUDA_TRASLADOS: TextoAyuda = {
  titulo: "Traslados entre bodegas",
  intro: "Mueve especies de una bodega a otra: entre distritos, o desde y hacia la bodega general. Cada fila se guarda sola.",
  puntos: [
    ["Mes", "Mes de trabajo. Solo se registra en meses abiertos."],
    ["Fecha", "Día del traslado."],
    ["Bodega origen y destino", "De dónde salen y a dónde llegan. La bodega general solo la usa el administrador."],
    ["Especie", "Al elegir especie y origen se propone el primer número disponible en la bodega de origen."],
    ["Serie, Del y Al", "Tramo que se traslada; los números deben estar en la bodega de origen."],
    ["Cantidad", "Se calcula sola: Al − Del + 1."],
    ["Nota", "Comentario libre, por ejemplo el número de oficio."],
    ["Existencias a hoy", "Panel derecho: elija una bodega para ver lo que tiene."],
  ],
};

export const AYUDA_REPORTES: TextoAyuda = {
  titulo: "Reportes oficiales",
  intro: "Los formularios de Tesorería armados con lo registrado. Se ven en pantalla y se descargan en PDF o Excel.",
  puntos: [
    ["Libro de Especies Municipales (TESO-008)", "El libro de una especie en un distrito y mes: saldo anterior, ingresos, realizadas, nulas y saldo a nueva cuenta, por rangos."],
    ["Libro de Existencias en bodega (TESO-010)", "Lo que entra y sale de la bodega del distrito para una especie."],
    ["Especies Realizadas (TESO-002)", "Lo vendido en el mes por especie y valor, con venta y descargo."],
    ["Control de Saldos (TESO-004)", "Saldos de todas las especies del distrito al final del mes."],
    ["Consolidado para Contabilidad", "Resumen de todos los distritos (solo para usuarios sin distrito asignado)."],
    ["Distrito, Especie y Mes", "Según el reporte se pide uno u otro."],
    ["Ver PDF y Excel", "Ver PDF lo muestra listo para imprimir; Excel descarga el mismo reporte para trabajarlo."],
    ["Títulos y filas", "Los títulos salen de Catálogos → 2. Especies por distrito; los rótulos y qué filas salen siempre, de 3. Tarifas."],
    ["Firmas", "Quién firma cada reporte se configura en la pestaña «Firmas» de esta misma pantalla; sale quien ocupaba el cargo al final del mes del reporte."],
    ["Al cerrar el mes", "Realizadas y Control de Saldos quedan guardados tal como se entregaron (ver Cierre de mes)."],
  ],
};

export const AYUDA_CIERRE: TextoAyuda = {
  titulo: "Cierre de mes",
  intro: "Cerrar un mes lo congela: ya no admite cambios y se guardan los reportes entregados a Contabilidad. Se hace por distrito, o en todos a la vez.",
  puntos: [
    ["Distrito y Año", "Muestra los 12 meses del año para ese distrito."],
    ["Mes", "Haga clic en el nombre para abrir su Hoja de cuadre."],
    ["Movimientos", "Cuántos registros tiene el mes."],
    ["Estado", "Abierto o Cerrado (con la fecha y quién lo cerró)."],
    ["Pendientes", "Filas incompletas o rechazadas en la Hoja de cuadre: hay que corregirlas o borrarlas antes de cerrar. También avisa si hay meses anteriores abiertos."],
    ["Emitidos al cerrar", "Especies Realizadas y Control de Saldos guardados al cerrar; el cursor muestra su huella (SHA-256) para comprobar que no cambiaron."],
    ["Cerrar mes", "Se cierra en orden: si hay meses anteriores abiertos, el botón dice «Cerrar hasta…» y los cierra primero."],
    ["Cerrar en todos los distritos", "Elija el mes y presione «Cerrar en todos»: se cierra en cada distrito activo (y antes los meses anteriores con movimientos). Al terminar se muestra el resultado por distrito; el que tenga filas pendientes queda abierto con el motivo."],
    ["Reabrir", "Escriba el motivo (mínimo 5 letras) y presione Reabrir. Se reabre del último mes cerrado hacia atrás."],
    ["Bitácora", "Cada cierre y reapertura queda registrado con usuario, fecha y motivo."],
  ],
};

export const AYUDA_PARALELO: TextoAyuda = {
  titulo: "Marcha en paralelo",
  intro: "Mientras se confía en el sistema, el mes se lleva en el sistema y en el libro Excel de siempre. Aquí se comparan número por número.",
  puntos: [
    ["Distrito y Mes", "Mes que se quiere comparar (por defecto, el anterior al actual)."],
    ["Subir libro…", "Elija el archivo Excel del libro de esa especie. Se busca la hoja del mes. El archivo solo se lee: no se guarda ni se modifica."],
    ["Resultado", "✓ Coincide, o cuántas secciones (saldo anterior, ingresos, realizadas, nulas, saldo final) tienen diferencias."],
    ["Avisos del Excel", "Cosas raras encontradas en el libro, como filas que no empalman."],
    ["Ver detalle", "Muestra por sección lo que dice el Excel, lo que dice el sistema y los números que no coinciden, con un enlace a la Hoja de cuadre para corregir."],
  ],
};

export const AYUDA_BUSCAR: TextoAyuda = {
  titulo: "¿Dónde está el número…?",
  intro: "Muestra la historia completa de un número: en qué compra entró, a quién se entregó, si se trasladó, vendió o anuló.",
  puntos: [
    ["Especie", "Especie del documento."],
    ["Número", "Correlativo impreso que busca."],
    ["Serie (opcional)", "Si la especie tiene varias series, escríbala para no mezclar resultados."],
    ["Resultado", "Cada movimiento en orden, con fecha, tipo, de dónde a dónde y el distrito. El último indica dónde está ahora."],
    ["Atajo", "También puede buscar desde el cuadro «Buscar un correlativo…» de arriba."],
  ],
};

export const AYUDA_RECEPTORES: TextoAyuda = {
  titulo: "Bodegas, cajas y receptores",
  intro: "Quién tiene físicamente las especies: la bodega de cada distrito (y la general) y las cajas o personas que las reciben para vender.",
  puntos: [
    ["Distrito", "Distrito al que pertenece. «General» es la bodega general, sin distrito."],
    ["Tipo", "Bodega (se crea con el sistema) o Caja / receptor (las que usted agrega)."],
    ["Nombre", "Cómo se llama en las listas, por ejemplo CAJA 1 o RASTRO."],
    ["Responsable", "Persona que recibe y firma el acta de entrega."],
    ["Cargo", "Se imprime en el acta, por ejemplo «ENCARGADA DE CAJA N°2»."],
    ["Activo", "Desmarque para que deje de salir en las listas; lo registrado se conserva."],
    ["Borrar", "Aparece solo en cajas o receptores que no tienen entregas, actas ni movimientos (por ejemplo, uno creado por error). Los que ya se usaron no se borran: se desactivan."],
    ["Agregar", "Escriba en la última fila: primero el distrito y luego el nombre. Cada cambio se guarda al salir de la celda."],
  ],
};

export const AYUDA_CUADRE_MES: TextoAyuda = {
  titulo: "Cuadre del mes",
  intro: "Resumen de esta especie en el mes, que se actualiza solo con cada fila guardada. Es la misma cuenta del libro de especies.",
  puntos: [
    ["Cuadra / No cuadra", "«Cuadra» cuando la cuenta (saldo anterior + ingresos − realizadas − nulas − traslados enviados) da lo mismo que los números que de verdad quedan. «No cuadra» indica que algo falta o sobra: revise las filas en rojo o en blanco."],
    ["Saldo anterior", "Documentos que quedaron al terminar el mes anterior."],
    ["Ingresos (compras y traslados)", "Lo que entró este mes: compras al M.H. y traslados recibidos de otra bodega."],
    ["Realizadas", "Lo vendido este mes (filas de tipo Realizada)."],
    ["Nulas", "Lo anulado, dañado o perdido este mes (filas de tipo Nula)."],
    ["Traslados enviados", "Solo aparece si salieron documentos hacia otra bodega."],
    ["Saldo a nueva cuenta", "Lo que queda para el mes siguiente. Entregar a una caja no lo cambia: los documentos siguen siendo del distrito."],
    ["Venta", "Dinero cobrado por lo realizado, según el precio de venta de la tarifa."],
    ["Descargo", "Costo de lo realizado y lo nulo, según el precio de costo de la tarifa: lo que sale del inventario."],
    ["Siguiente disponible", "Primer número sin usar de cada serie (y valor): por ahí debería empezar la próxima fila."],
    ["Saldo a nueva cuenta (rangos)", "Los tramos exactos que quedan, con su cantidad. Sirve para comparar con el libro o con lo que hay físicamente."],
  ],
};

export const AYUDA_CUADRE_RAPIDO: TextoAyuda = {
  titulo: "Cuadre rápido por nulas",
  intro: "Atajo para cuando solo se sabe hasta dónde se vendió y cuáles salieron nulos: en lugar de escribir cada tramo, el sistema arma todas las filas.",
  puntos: [
    ["Serie", "Serie de los documentos. Viene propuesta con la serie en uso."],
    ["Primero", "Primer número usado en el mes. Viene propuesto con el siguiente disponible."],
    ["Último", "Último número usado en el mes (el más alto vendido o anulado)."],
    ["Nulas", "Los números anulados, separados por coma. Pueden ser sueltos (162336) o rangos (162348-162350). Deben estar entre el primero y el último."],
    ["Generar filas", "Agrega al final de la hoja: tramos Realizada entre nula y nula, y una fila Nula por cada nula. Todo con la fecha propuesta del mes."],
    ["Ejemplo", "Primero 33696, Último 33795, Nulas 33700, 33750-33751 → Realizada 33696–33699, Nula 33700, Realizada 33701–33749, Nula 33750–33751, Realizada 33752–33795."],
    ["Después", "Las filas se guardan igual que si las escribiera a mano: revíselas en la tabla y corrija la fecha o la caja si hace falta."],
  ],
};

export const AYUDA_FIRMAS: TextoAyuda = {
  titulo: "Firmas",
  intro: "Quién firma los reportes oficiales. Cuando cambia la persona de un cargo (por ejemplo, nueva tesorera o nuevo alcalde) se registra aquí con la fecha desde la que firma.",
  puntos: [
    ["Quién firma cada documento", "Para cada formulario (TESO-008, TESO-010, TESO-002…) elija el cargo de la firma izquierda y de la derecha, o «Sin firma». Se guarda al cambiarla."],
    ["Hoja aparte", "Marcado: el lugar y la fecha con las firmas salen en una página nueva (PDF y Excel). Útil cuando la tabla llena la hoja."],
    ["Espacio arriba", "Milímetros libres sobre la línea de firma, para firmar a mano y sellar. Normal: 15 mm; con sello, 30 mm o más (máximo 150)."],
    ["Cambiar firmante", "Escriba el nombre tal como sale en la firma, el cargo que va debajo (TESORERA o TESORERO MUNICIPAL) y desde qué fecha firma."],
    ["Meses anteriores", "Cada reporte usa a quien ocupaba el cargo al final de ese mes: los meses anteriores siguen saliendo con la persona de entonces. Los PDF emitidos al cerrar un mes no cambian nunca."],
    ["Historial", "Muestra quién ocupó el cargo y desde cuándo. «Quitar» borra un registro equivocado (no se puede quitar el único)."],
    ["Nuevo cargo", "Agregue otro cargo que firme (por ejemplo Gerencia Financiera) y luego asígnelo a los documentos."],
  ],
};
