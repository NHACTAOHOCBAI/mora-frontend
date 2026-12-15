import {useQuery,useQueryClient,useMutation} from "@tanstack/react-query";
import {useAuth} from "@/features/auth/hooks/useAuth";
import {apiClient} from "@/services/api-client";
import {toast} from "sonner";

export interface Progress {status:string;collapsed:boolean;steps:number}
export function useOnboarding(){
  const {user}=useAuth();
  const cache=useQueryClient();
  const key=["onboarding",user?.id];
  const query=useQuery({queryKey:key,enabled:!!user,staleTime:0,refetchOnWindowFocus:true,
    queryFn:async()=> (await apiClient.get("/users/onboarding")).data.result as Progress});
  const action=useMutation({mutationFn:async(action:string)=>(await apiClient.patch("/users/onboarding",{action})).data.result as Progress,
    onSuccess:data=>cache.setQueryData(key,data),onError:e=>toast.error(e.message)});
  return {data:query.data,action};
}
export async function recordPage(documentId:number,messageId?:number,page?:number){
  await apiClient.post("/users/onboarding/events",{documentId,messageId,page});
}
