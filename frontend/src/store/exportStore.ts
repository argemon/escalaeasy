import { create } from "zustand";
import { track } from "../lib/analytics";
import { cancelQueuedExport, type ExportProgress } from "../lib/queuedExport";
import { exportSchedulePdf } from "../lib/schedulePdf";
import type { EscalaEasyDocument } from "../types/schedule";

type ExportState={active:boolean;cancelling:boolean;progress?:ExportProgress;updatedAt:number;message?:string;failed:boolean;
  startPdf:(document:EscalaEasyDocument)=>Promise<void>;cancel:()=>Promise<void>;dismiss:()=>void};
export const useExportStore=create<ExportState>((set,get)=>({
  active:false,cancelling:false,updatedAt:0,failed:false,
  startPdf:async document=>{
    if(get().active)return;
    track("pdf_started");
    // Freeze the submitted snapshot even if the user edits while waiting.
    const submitted=structuredClone(document);
    set({active:true,cancelling:false,progress:undefined,message:undefined,failed:false,updatedAt:Date.now()});
    try{
      const downloaded=await exportSchedulePdf(submitted,progress=>set(progress.reconnecting?{progress}:{progress,updatedAt:Date.now()}));
      track(downloaded?"pdf_download":"pdf_cancelled");
      set({message:downloaded?"PDF preparado. O download foi iniciado com a escala salva no momento do pedido.":"Exportação cancelada. Seu planejamento foi mantido."});
    }catch(error){track("pdf_failed");set({failed:true,message:error instanceof Error?error.message:"Não foi possível exportar o PDF."});}
    finally{set({active:false,cancelling:false,progress:undefined});}
  },
  cancel:async()=>{
    const id=get().progress?.id;
    if(!get().active||!id||get().cancelling)return;
    set({cancelling:true,message:undefined});
    try{await cancelQueuedExport(id);}
    catch{if(get().active)set({cancelling:false,message:"Não foi possível confirmar o cancelamento. Continuamos acompanhando seu pedido; tente novamente."});}
  },
  dismiss:()=>set({message:undefined,failed:false})
}));
