const XLSX = require('xlsx');

try {
  console.log('🔍 ANÁLISIS PROFUNDO DEL EXCEL...');
  
  const workbook = XLSX.readFile('./INFORME ALICANTE .xlsx');
  const worksheet = workbook.Sheets["MATRIZ DE ALICANTE "];
  const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: null });
  
  console.log(`📊 Total filas: ${jsonData.length}`);
  console.log(`📊 Total columnas: ${jsonData[0]?.length || 0}`);
  
  // ANÁLISIS COMPLETO de valores CONTRATOS
  console.log('\n🎯 ANÁLISIS COMPLETO - Columna CONTRATOS (col 5):');
  const contractValues = {};
  let firmadoRows = [];
  
  for (let i = 1; i < jsonData.length; i++) {
    const contractValue = jsonData[i][5];
    if (contractValue) {
      const value = contractValue.toString().trim();
      contractValues[value] = (contractValues[value] || 0) + 1;
      
      if (value === 'FIRMADO') {
        firmadoRows.push(i + 1); // +1 para número de fila real
      }
    }
  }
  
  console.log('📋 Todos los valores CONTRATOS encontrados:');
  Object.entries(contractValues).forEach(([value, count]) => {
    console.log(`  "${value}": ${count} veces`);
  });
  
  console.log(`\n🎯 TOTAL FILAS FIRMADO: ${firmadoRows.length}`);
  console.log(`📊 Primeras 20 filas FIRMADO: ${firmadoRows.slice(0, 20).join(', ')}`);
  
  // ANÁLISIS de cédulas en filas FIRMADO
  console.log('\n👤 ANÁLISIS CÉDULAS en filas FIRMADO:');
  let withCedula = 0;
  let withoutCedula = 0;
  let cedulaTypes = {};
  
  firmadoRows.slice(0, 50).forEach(rowNum => {
    const rowIndex = rowNum - 1;
    const cedula = jsonData[rowIndex][11];
    
    if (cedula && cedula.toString().trim() !== '') {
      withCedula++;
      const type = typeof cedula;
      cedulaTypes[type] = (cedulaTypes[type] || 0) + 1;
    } else {
      withoutCedula++;
      console.log(`  ❌ Sin cédula en fila ${rowNum}`);
    }
  });
  
  console.log(`📊 Con cédula: ${withCedula}, Sin cédula: ${withoutCedula} (primeras 50 FIRMADO)`);
  console.log('📋 Tipos de cédula encontrados:', cedulaTypes);
  
  // ANÁLISIS de cuotas en una fila FIRMADO típica
  console.log('\n💰 ANÁLISIS DE CUOTAS en fila FIRMADO típica:');
  const sampleRowIndex = firmadoRows[10] - 1; // Fila 11 FIRMADO como ejemplo
  const sampleRow = jsonData[sampleRowIndex];
  
  console.log(`📄 Analizando fila ${firmadoRows[10]} (índice ${sampleRowIndex})`);
  
  // Cuotas iniciales
  console.log('\n🏁 Cuotas iniciales:');
  console.log(`  Cuota inicial 1 (col 20): ${sampleRow[20]} (${typeof sampleRow[20]})`);
  console.log(`  Método pago 1 (col 21): ${sampleRow[21]} (${typeof sampleRow[21]})`);
  console.log(`  Cuota inicial 2 (col 22): ${sampleRow[22]} (${typeof sampleRow[22]})`);
  console.log(`  Método pago 2 (col 23): ${sampleRow[23]} (${typeof sampleRow[23]})`);
  console.log(`  Cuota inicial 3 (col 24): ${sampleRow[24]} (${typeof sampleRow[24]})`);
  
  // Cuotas regulares - primeras 5
  console.log('\n🔄 Primeras 5 cuotas regulares:');
  for (let cuotaNum = 1; cuotaNum <= 5; cuotaNum++) {
    const cuotaColIndex = 27 + (cuotaNum - 1) * 2;
    const metodoColIndex = 28 + (cuotaNum - 1) * 2;
    
    console.log(`  Cuota #${cuotaNum} (col ${cuotaColIndex}): ${sampleRow[cuotaColIndex]} (${typeof sampleRow[cuotaColIndex]})`);
    console.log(`  Método #${cuotaNum} (col ${metodoColIndex}): ${sampleRow[metodoColIndex]} (${typeof sampleRow[metodoColIndex]})`);
  }
  
  // Cuota #30
  console.log('\n🏁 Cuota final:');
  console.log(`  Cuota #30 (col 85): ${sampleRow[85]} (${typeof sampleRow[85]})`);
  console.log(`  RECAUDADO (col 86): ${sampleRow[86]} (${typeof sampleRow[86]})`);
  
  // Comportamiento cliente
  console.log('\n🎭 Comportamiento cliente:');
  console.log(`  Comportamiento (col 96): ${sampleRow[96]} (${typeof sampleRow[96]})`);
  
  // Contar cuotas con valor > 0 en primeras 10 filas FIRMADO
  console.log('\n💎 CONTEO DE CUOTAS CON VALOR:');
  let totalPaymentsFound = 0;
  
  firmadoRows.slice(0, 10).forEach(rowNum => {
    const rowIndex = rowNum - 1;
    const row = jsonData[rowIndex];
    let paymentsInRow = 0;
    
    // Cuotas iniciales
    if (row[20] && Number(row[20]) > 0) paymentsInRow++;
    if (row[22] && Number(row[22]) > 0) paymentsInRow++;
    if (row[24] && Number(row[24]) > 0) paymentsInRow++;
    
    // Cuotas regulares 1-30
    for (let cuotaNum = 1; cuotaNum <= 30; cuotaNum++) {
      let cuotaColIndex;
      if (cuotaNum <= 29) {
        cuotaColIndex = 27 + (cuotaNum - 1) * 2;
      } else {
        cuotaColIndex = 85; // Cuota #30
      }
      
      const cuotaValue = row[cuotaColIndex];
      if (cuotaValue && Number(cuotaValue) > 0) {
        paymentsInRow++;
      }
    }
    
    totalPaymentsFound += paymentsInRow;
    console.log(`  Fila ${rowNum}: ${paymentsInRow} pagos encontrados`);
  });
  
  console.log(`\n📊 TOTAL PAGOS en primeras 10 filas FIRMADO: ${totalPaymentsFound}`);
  console.log(`📊 Promedio pagos por fila: ${(totalPaymentsFound / 10).toFixed(1)}`);
  console.log(`📊 ESTIMACIÓN TOTAL: ${Math.round((totalPaymentsFound / 10) * firmadoRows.length)} pagos`);

} catch (error) {
  console.error('❌ Error:', error.message);
}