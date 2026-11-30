/* Ativação isolada do novo Supabase. A aplicação principal ainda aponta à origem. */
const AUTH_URL = "https://zpoxuqjmjgxlxvwdzwps.supabase.co";
const PUBLIC_KEY = "sb_publishable_AW2oAoSGKbQqaTp2q4cNEg_vJ__OEWi";
const REDIRECT = "https://moraesijui.github.io/karaoke-show/ativar-conta.html";
let pendingToken = "";
const $ = id => document.getElementById(id);
const show = (message,error=false) => {
  $("message").textContent=message;
  $("message").classList.toggle("error",error);
};
const busy = (form,value) => {form.querySelector("button").disabled=value;};
const query = async (path,options={})=>{
  const response=await fetch(AUTH_URL+path,{
    method:options.method||"GET",
    headers:{apikey:PUBLIC_KEY,"Content-Type":"application/json",...(options.token?{Authorization:"Bearer "+options.token}:{})},
    body:options.data?JSON.stringify(options.data):undefined
  });
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(data?.msg||data?.error_description||data?.message||data?.error||"HTTP "+response.status);
  return data;
};
function verifyCallbackParams(locationObject){
  const hash=new URLSearchParams(locationObject.hash.replace(/^#/,""));
  const search=new URLSearchParams(locationObject.search);
  return {
    token:hash.get("access_token"),
    type:hash.get("type")||search.get("type"),
    tokenHash:search.get("token_hash"),
    error:hash.get("error_description")||search.get("error_description")||hash.get("error")||search.get("error"),
    code:search.get("code")
  };
}
async function start(){
  const callback=verifyCallbackParams(location);
  if(location.hash||location.search)history.replaceState(null,"",location.pathname);
  if(callback.error){
    show("Este convite já foi utilizado ou expirou. Seu e-mail pode estar confirmado. Solicite um link novo de redefinição de senha abaixo.",true);
    $("recover").hidden=false;return;
  }
  if(callback.token && ["invite","recovery","signup","magiclink"].includes(callback.type||"")){
    pendingToken=callback.token;
    $("new-password").hidden=false;
    show("Link reconhecido. Defina uma senha para a conta do novo Karaoke Show.");
    return;
  }
  if(callback.tokenHash && ["invite","recovery"].includes(callback.type||"")){
    try{
      const result=await query("/auth/v1/verify",{method:"POST",data:{type:callback.type,token_hash:callback.tokenHash}});
      if(!result.access_token)throw Error("Token não retornado pelo Supabase.");
      pendingToken=result.access_token;
      $("new-password").hidden=false;
      show("Link validado. Defina a senha da conta do novo Karaoke Show.");
      return;
    }catch{
      show("Este link não pôde ser confirmado. Peça um novo link de recuperação.",true);
      $("recover").hidden=false;return;
    }
  }
  if(callback.code){
    show("O link usa um formato de confirmação que esta página não consegue concluir. Solicite uma recuperação de senha abaixo.",true);
  }else{
    show("Conta do novo Supabase: use a recuperação abaixo para definir ou trocar sua senha. Não utilize o convite antigo.");
  }
  $("recover").hidden=false;
  $("test-login").hidden=false;
}
$("recover").addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget,email=String(new FormData(form).get("email")||"").trim();
  if(!email){show("Informe o e-mail cadastrado.",true);return;}
  busy(form,true);
  try{
    await query("/auth/v1/recover?redirect_to="+encodeURIComponent(REDIRECT),{method:"POST",data:{email}});
    show("Se o e-mail estiver cadastrado, você receberá um link para definir a senha. Use apenas o e-mail mais recente.");
  }catch(err){
    show("Falha ao solicitar recuperação: "+err.message,true);
  }finally{busy(form,false);}
});
$("new-password").addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget,values=new FormData(form);
  const pass=String(values.get("password")||"");
  if(pass.length<10||pass.length>72){show("A senha precisa ter entre 10 e 72 caracteres.",true);return;}
  if(pass!==values.get("confirm")){show("As senhas não coincidem.",true);return;}
  busy(form,true);
  try{
    await query("/auth/v1/user",{method:"PUT",token:pendingToken,data:{password:pass}});
    pendingToken="";
    form.reset();form.hidden=true;
    $("test-login").hidden=false;
    show("Senha salva no NOVO Supabase. Você pode testar o acesso de administrador abaixo, sem alterar o site principal.");
  }catch(err){
    show("Não foi possível definir a senha: "+err.message,true);
  }finally{busy(form,false);}
});
$("test-login").addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget,values=new FormData(form);
  busy(form,true);
  try{
    const auth=await query("/auth/v1/token?grant_type=password",{
      method:"POST",data:{email:String(values.get("email")||"").trim(),password:String(values.get("password")||"")}
    });
    if(!auth.access_token)throw Error("Sessão não retornada.");
    const res=await fetch(AUTH_URL+"/rest/v1/ks_admins?select=user_id&limit=1",{
      headers:{apikey:PUBLIC_KEY,Authorization:"Bearer "+auth.access_token}
    });
    if(!res.ok)throw Error("Não foi possível verificar o papel administrador.");
    const roles=await res.json();
    if(!Array.isArray(roles)||!roles.length)throw Error("Conta autenticada, mas sem acesso administrativo.");
    form.reset();
    show("Acesso confirmado! Seu login e as permissões administrativas estão funcionando no Supabase secundário.");
  }catch(err){
    show("Não foi possível validar o acesso: "+err.message,true);
  }finally{busy(form,false);}
});
start().catch(()=>{$("recover").hidden=false;show("Erro ao validar o link. Solicite a recuperação de senha.",true);});
