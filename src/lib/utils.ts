import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface ExportColumnConfig<T> {
  label: string;
  getValue: (item: T) => any;
}

function escapeXml(unsafe: string): string {
  return unsafe.replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case '\'': return '&apos;';
      case '"': return '&quot;';
      default: return c;
    }
  });
}

export function exportToCSV<T>(
  data: T[],
  configs: ExportColumnConfig<T>[],
  fileName: string
) {
  const numCols = configs.length;
  const sheetName = 'Data Export';
  
  // Calculate column widths dynamically based on content length
  const columnWidths = configs.map(c => {
    let maxLen = c.label.length;
    for (const item of data) {
      const val = c.getValue(item);
      if (val !== null && val !== undefined) {
        const str = String(val);
        if (str.length > maxLen) {
          maxLen = str.length;
        }
      }
    }
    // Translate characters to Excel points (approx 7.5 points per character, min 80, max 300)
    return Math.min(300, Math.max(80, maxLen * 7.5 + 15));
  });

  const columnsXml = columnWidths.map(w => `   <Column ss:Width="${w}"/>`).join('\n');
  
  // Build header row XML
  const headerCells = configs.map(c => {
    return `    <Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(c.label)}</Data></Cell>`;
  }).join('\n');
  
  // Build data rows XML
  const dataRows = data.map((item, idx) => {
    const styleID = idx % 2 === 0 ? 'DataCell' : 'AltDataCell';
    const cells = configs.map(c => {
      const val = c.getValue(item);
      if (val === null || val === undefined || val === '') {
        return `    <Cell ss:StyleID="${styleID}"><Data ss:Type="String"></Data></Cell>`;
      }
      
      const strVal = String(val);
      const numVal = Number(strVal);
      const isLeadingZero = strVal.startsWith('0') && strVal.length > 1;
      const isTooLong = strVal.length > 11;
      const isNumeric = strVal !== '' && !isNaN(numVal) && isFinite(numVal);
      
      // Format as number if it's a valid standard number, but avoid formatting ZIP codes, IDs or phone numbers starting with 0 as numbers.
      if (isNumeric && !isLeadingZero && !isTooLong) {
        return `    <Cell ss:StyleID="${styleID}"><Data ss:Type="Number">${numVal}</Data></Cell>`;
      }
      
      return `    <Cell ss:StyleID="${styleID}"><Data ss:Type="String">${escapeXml(strVal)}</Data></Cell>`;
    }).join('\n');
    
    return `   <Row ss:Height="20">\n${cells}\n   </Row>`;
  }).join('\n');
  
  const xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <DocumentProperties xmlns="urn:schemas-microsoft-com:office:office">
  <Author>Office Boy</Author>
  <Created>${new Date().toISOString()}</Created>
 </DocumentProperties>
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center" ss:Horizontal="Center"/>
   <Borders/>
   <Font ss:FontName="Calibri" x:Family="Swiss" ss:Size="11" ss:Color="#000000"/>
   <Interior/>
   <NumberFormat/>
   <Protection/>
  </Style>
  <Style ss:ID="Header">
   <Font ss:FontName="Calibri" x:Family="Swiss" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#1A365D" ss:Pattern="Solid"/>
   <Alignment ss:Vertical="Center" ss:Horizontal="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#1A365D"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#1A365D"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#1A365D"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#1A365D"/>
   </Borders>
  </Style>
  <Style ss:ID="DataCell">
   <Font ss:FontName="Calibri" x:Family="Swiss" ss:Size="11" ss:Color="#000000"/>
   <Alignment ss:Vertical="Center" ss:Horizontal="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/>
   </Borders>
  </Style>
  <Style ss:ID="AltDataCell">
   <Font ss:FontName="Calibri" x:Family="Swiss" ss:Size="11" ss:Color="#000000"/>
   <Interior ss:Color="#F1F5F9" ss:Pattern="Solid"/>
   <Alignment ss:Vertical="Center" ss:Horizontal="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/>
    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/>
    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/>
    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#94A3B8"/>
   </Borders>
  </Style>
 </Styles>
 <Worksheet ss:Name="${sheetName}">
  <Table>
${columnsXml}
   <Row ss:Height="25">
${headerCells}
   </Row>
${dataRows}
  </Table>
  <WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel">
   <ProtectObjects>False</ProtectObjects>
   <ProtectScenarios>False</ProtectScenarios>
   <AutoFilter x:Range="R1C1:R${Math.max(1, data.length + 1)}C${numCols}" xmlns="urn:schemas-microsoft-com:office:excel"/>
  </WorksheetOptions>
 </Worksheet>
</Workbook>`;

  const blob = new Blob([xmlContent], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  
  let cleanFileName = fileName;
  if (cleanFileName.toLowerCase().endsWith('.csv')) {
    cleanFileName = cleanFileName.slice(0, -4);
  }
  if (!cleanFileName.toLowerCase().endsWith('.xls')) {
    cleanFileName = `${cleanFileName}.xls`;
  }
  
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', cleanFileName);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}


