import type {Client} from '../types/task';
import {officeDay} from './attendanceService.ts';

// Office Boy exports Excel 2003 XML with an .xls extension.
export function spreadsheetRows(text:string) {
  if(!text.trimStart().startsWith('<') || /<!DOCTYPE|<!ENTITY/i.test(text))
    throw Error('Choose Excel XML Spreadsheet 2003, such as the Office Boy client export.');
  const xml=new DOMParser().parseFromString(text,'application/xml');
  const ns='urn:schemas-microsoft-com:office:spreadsheet';
  const sheets=xml.getElementsByTagNameNS(ns,'Worksheet');
  if(xml.querySelector('parsererror') || sheets.length!==1) throw Error('Use one valid Excel XML worksheet.');
  return Array.from(sheets[0].getElementsByTagNameNS(ns,'Row'),row=>{
    const values:string[]=[];
    for(const cell of Array.from(row.getElementsByTagNameNS(ns,'Cell'))){
      const index=Number(cell.getAttributeNS(ns,'Index') || values.length+1);
      if(!Number.isInteger(index)||index<=values.length||index>12||cell.hasAttributeNS(ns,'Formula'))
        throw Error('Use plain values in up to 12 columns.');
      while(values.length<index-1) values.push('');
      values.push(cell.getElementsByTagNameNS(ns,'Data')[0]?.textContent?.trim()||'');
    }
    return values;
  }).filter(row=>row.some(Boolean));
}

export function importClients([header,...rows]:string[][],existing:Client[]) {
  const columns=header?.map(v=>v.trim().toLowerCase())||[];
  if(!columns.some(h=>['name','identity / registered name'].includes(h)) || !rows.length || rows.length>5000)
    throw Error('Provide a Name column and 1–5,000 clients.');
  if(new Set(columns).size!==columns.length || columns.some(h=>!['name','identity / registered name','type','legal type','tax identification','gst','pan','phone','email','address'].includes(h)))
    throw Error('Check the column names and remove duplicate columns.');
  const names=new Set(existing.map(c=>c.name.trim().toLowerCase()));
  const gst=new Set(existing.map(c=>c.gstNumber?.trim().toUpperCase()));
  return rows.map((row,index)=>{
    const field=(key:string)=>row[columns.indexOf(key)]?.trim()||'';
    const name=field('name')||field('identity / registered name');
    const type=field('type')||field('legal type')||'Individual';
    const tax=field('tax identification');
    const match=tax.match(/^GST: (.+?) \| PAN: (.+)$/i);
    const clean=(v?:string)=>!v||v==='N/A'?'':v.toUpperCase();
    const gstNumber=clean(field('gst')||match?.[1]),panNumber=clean(field('pan')||match?.[2]);
    if(!name||row.length>columns.length||!['Company','Individual','Firm'].includes(type)||
      (tax&&!match)||names.has(name.toLowerCase())||(gstNumber&&gst.has(gstNumber)))
      throw Error('Check row '+(index+2)+' for missing, invalid or duplicate client details. No rows imported.');
    names.add(name.toLowerCase());
    if(gstNumber) gst.add(gstNumber);
    return {id:crypto.randomUUID(),name,type:type as Client['type'],gstNumber,panNumber,
      email:field('email'),phone:field('phone'),address:field('address'),createdAt:officeDay()};
  });
}
