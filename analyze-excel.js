const XLSX = require('xlsx');
const fs = require('fs');

try {
  console.log('🔍 Analizando archivo Excel...');
  
  // Leer el archivo
  const filePath = './INFORME ALICANTE .xlsx';
  const workbook = XLSX.readFile(filePath);
  
  console.log(`📋 Hojas disponibles: ${workbook.SheetNames.join(', ')}`);
  
  // Buscar la hoja correcta
  const sheetName = "MATRIZ DE ALICANTE ";
  let worksheet;
  
  if (workbook.SheetNames.includes(sheetName)) {
    worksheet = workbook.Sheets[sheetName];
    console.log(`✅ Encontrada hoja: "${sheetName}"`);
  } else {
    console.log(`❌ No se encontró la hoja "${sheetName}"`);
    console.log('📋 Hojas disponibles:');
    workbook.SheetNames.forEach((name, i) => {
      console.log(`  ${i + 1}. "${name}"`);
    });
    
    // Usar la primera hoja disponible
    const firstSheetName = workbook.SheetNames[0];
    worksheet = workbook.Sheets[firstSheetName];
    console.log(`🔄 Usando primera hoja: "${firstSheetName}"`);
  }
  
  // Convertir a JSON
  const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: null });
  
  console.log(`📊 Total filas en Excel: ${jsonData.length}`);
  console.log(`📊 Total columnas en primera fila: ${jsonData[0]?.length || 0}`);
  
  // Mostrar headers (primera fila)
  if (jsonData.length > 0) {
    console.log('\n📋 HEADERS (primera fila):');
    const headers = jsonData[0];
    headers.forEach((header, i) => {
      if (header) {
        console.log(`  Col ${i}: "${header}"`);
      }
    });
  }
  
  // Verificar columna CONTRATOS (col 5)
  if (jsonData.length > 1) {
    console.log('\n🔍 Analizando columna CONTRATOS (col 5):');
    const contractValues = {};
    let firmadoCount = 0;
    
    for (let i = 1; i < Math.min(jsonData.length, 100); i++) { // Analizar primeras 100 filas
      const contractValue = jsonData[i][5];
      if (contractValue) {
        const value = contractValue.toString().trim();
        contractValues[value] = (contractValues[value] || 0) + 1;
        if (value === 'FIRMADO') firmadoCount++;
      }
    }
    
    console.log('Valores encontrados en primeras 100 filas:');
    Object.entries(contractValues).forEach(([value, count]) => {
      console.log(`  "${value}": ${count} veces`);
    });
    
    console.log(`\n🎯 Filas FIRMADO en primeras 100: ${firmadoCount}`);
  }
  
  // Verificar columnas de cédula (col 11)
  if (jsonData.length > 1) {
    console.log('\n👤 Analizando columna CEDULA (col 11):');
    let withCedula = 0;
    let withoutCedula = 0;
    
    for (let i = 1; i < Math.min(jsonData.length, 50); i++) { // Analizar primeras 50 filas
      const cedula = jsonData[i][11];
      if (cedula && cedula.toString().trim() !== '') {
        withCedula++;
        if (i <= 10) {
          console.log(`  Fila ${i + 1}: "${cedula}" (tipo: ${typeof cedula})`);
        }
      } else {
        withoutCedula++;
      }
    }
    
    console.log(`📊 Con cédula: ${withCedula}, Sin cédula: ${withoutCedula} (de primeras 50)`);
  }
  
  // Verificar una fila completa como ejemplo
  if (jsonData.length > 10) {
    console.log('\n📄 EJEMPLO - Fila 10 completa:');
    const row = jsonData[10];
    row.forEach((cell, i) => {
      if (cell !== null && cell !== undefined && cell !== '') {
        console.log(`  Col ${i}: "${cell}" (${typeof cell})`);
      }
    });
  }

} catch (error) {
  console.error('❌ Error analizando Excel:', error.message);
}