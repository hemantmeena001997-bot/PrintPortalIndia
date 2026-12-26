const year=document.querySelector("#year");
if(year) year.textContent=String(new Date().getFullYear());

function csrfToken(){
  const entry=document.cookie.split("; ").find(item=>item.startsWith("__Host-ppi_csrf="));
  return entry?decodeURIComponent(entry.split("=").slice(1).join("=")):"";
}
async function api(path,options={}){
  const headers={"Content-Type":"application/json",...(options.headers||{})};
  if(options.method&&options.method!=="GET") headers["X-CSRF-Token"]=csrfToken();
  const response=await fetch(path,{...options,headers,credentials:"same-origin",cache:"no-store"});
  const data=await response.json().catch(()=>({error:"Server response समझ नहीं आया।"}));
  if(!response.ok) throw new Error(data.error||"Request असफल हुआ।");
  return data;
}

const loginForm=document.querySelector("#loginForm");
const loginMessage=document.querySelector("#loginMessage");
const signedIn=document.querySelector("#signedIn");
const lookupForm=document.querySelector("#panLookupForm");
const lookupStatus=document.querySelector("#panLookupStatus");
const lookupResult=document.querySelector("#panLookupResult");

function setSignedIn(customer){
  signedIn.hidden=!customer;
  loginForm.hidden=Boolean(customer);
  const mobile=customer?.mobile||"";
  document.querySelector("#signedInMobile").textContent=mobile.length===10?`******${mobile.slice(-4)}`:mobile;
}
if(loginForm){
  loginForm.addEventListener("submit",async event=>{
    event.preventDefault();
    loginMessage.textContent="Login जाँच रहे हैं…";
    const mobile=document.querySelector("#mobile").value.trim();
    const password=document.querySelector("#password").value;
    try{
      const result=await api("/api/login",{method:"POST",body:JSON.stringify({mobile,password})});
      setSignedIn(result.customer||{mobile});
      loginMessage.textContent="Login सफल। अब Aadhaar-to-PAN lookup कर सकते हैं।";
      document.querySelector("#password").value="";
    }catch(error){loginMessage.textContent=error.message;}
  });
}

const logoutButton=document.querySelector("#logoutButton");
if(logoutButton){
  logoutButton.addEventListener("click",async()=>{
    try{await api("/api/logout",{method:"POST",body:"{}"});}catch{}
    setSignedIn(null);
    lookupResult.hidden=true;
    lookupStatus.textContent="आप logout हो गए हैं।";
  });
}

const bootstrapForm=document.querySelector("#adminBootstrapForm");
if(bootstrapForm){
  fetch("/api/admin/bootstrap/status",{credentials:"same-origin",cache:"no-store"})
    .then(response=>response.json())
    .then(data=>{if(data.available)bootstrapForm.hidden=false;})
    .catch(()=>{});
  bootstrapForm.addEventListener("submit",async event=>{
    event.preventDefault();
    const message=document.querySelector("#adminSetupMessage");
    message.textContent="Admin account बनाया जा रहा है…";
    try{
      const code=document.querySelector("#adminSetupCode").value;
      const result=await api("/api/admin/bootstrap",{method:"POST",headers:{"X-Admin-Bootstrap-Token":code},body:JSON.stringify({
        mobile:document.querySelector("#adminMobile").value.trim(),
        password:document.querySelector("#adminPassword").value
      })});
      message.textContent=result.message||"Admin account बन गया। अब login करें।";
      bootstrapForm.reset();
      bootstrapForm.hidden=true;
    }catch(error){message.textContent=error.message;}
  });
}

if(lookupForm){
  lookupForm.addEventListener("submit",async event=>{
    event.preventDefault();
    lookupResult.hidden=true;
    lookupStatus.textContent="";
    const aadhaar=document.querySelector("#panAadhaar").value.trim();
    const consent=document.querySelector("#panLookupConsent").checked;
    if(!consent){lookupStatus.textContent="पहले अपनी स्पष्ट सहमति दें।";return;}
    const button=lookupForm.querySelector('button[type="submit"]');
    button.disabled=true;
    lookupStatus.textContent="अधिकृत provider से lookup जाँचा जा रहा है…";
    try{
      const result=await api("/api/pan/aadhaar-lookup",{method:"POST",body:JSON.stringify({aadhaar,consent:true})});
      lookupResult.textContent="PAN Number: "+result.pan_number;
      lookupResult.hidden=false;
      lookupStatus.textContent="Lookup सफल।";
    }catch(error){
      lookupStatus.textContent=error.message;
    }finally{
      document.querySelector("#panAadhaar").value="";
      document.querySelector("#panLookupConsent").checked=false;
      button.disabled=false;
    }
  });
}

fetch("/api/me",{credentials:"same-origin",cache:"no-store"})
  .then(async response=>{if(!response.ok)throw new Error("not signed in");return response.json();})
  .then(data=>{if(data.customer)setSignedIn(data.customer);})
  .catch(()=>{});
