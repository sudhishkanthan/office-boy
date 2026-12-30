import {executeD1Query,isD1Initialized} from './cloudflareD1.ts';

export function generatePairingOtp(){
  const random=new Uint16Array(1);
  do { crypto.getRandomValues(random); } while(random[0]>=60000);
  return String(random[0]%10000).padStart(4,'0');
}

type PairingInfo={companyId?:string;companyName?:string;userName?:string};
const collection='desktop_pairing_v2';
const normalize=(email:string)=>email.trim().toLowerCase();

// Never queue short-lived codes or copy company credentials into the pairing table.
export async function publishPairingCode(email:string,otp:string,meta:PairingInfo) {
  const id=normalize(email);
  if(!id.includes('@') || !meta.companyId || !/^\d{4}$/.test(otp) || !isD1Initialized()) return false;
  const details=JSON.stringify({otp,companyId:meta.companyId,companyName:meta.companyName,userName:meta.userName});
  const rows=await executeD1Query(`
    INSERT INTO office_boy_data (collection,id,company_id,data,updated_at)
      VALUES (?,?,?,json_set(?, '$.expires',unixepoch()+60,'$.attempts',0),datetime('now'))
    ON CONFLICT(collection,id) DO UPDATE SET data=excluded.data,
      company_id=excluded.company_id,updated_at=excluded.updated_at RETURNING id`,
    [collection,id,meta.companyId,details]);
  return rows[0]?.id===id;
}

// An atomic update counts failures and consumes a matching code once across devices.
export async function verifyAndConsumePairing(email:string,code:string,_legacyCompanies?:unknown[]):Promise<{
  success:boolean; error?:string; companyId?:string; companyName?:string; userName?:string;
}>{
  const id=normalize(email);
  const invalid={success:false,error:'Code unavailable or expired. Check the desktop and try again.'};
  if(!id.includes('@')||!/^\d{4}$/.test(code.trim())||!isD1Initialized()) return invalid;
  const rows=await executeD1Query(`
    UPDATE office_boy_data SET data=CASE WHEN json_extract(data,'$.otp')=?
      THEN json_remove(data,'$.otp')
      ELSE json_set(data,'$.attempts',json_extract(data,'$.attempts')+1) END
    WHERE collection=? AND id=? AND json_extract(data,'$.expires')>unixepoch()
      AND json_extract(data,'$.otp') IS NOT NULL AND json_extract(data,'$.attempts')<5
    RETURNING CASE WHEN json_extract(data,'$.otp') IS NULL THEN data ELSE NULL END AS paired`,
    [code.trim(),collection,id]);
  if(!rows[0]?.paired) return invalid;
  const payload=JSON.parse(rows[0].paired);
  return {success:true,companyId:payload.companyId,companyName:payload.companyName,userName:payload.userName};
}
