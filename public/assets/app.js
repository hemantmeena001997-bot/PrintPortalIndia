const menuButton=document.querySelector("#menuButton"),mainNav=document.querySelector("#mainNav");
if(menuButton&&mainNav){menuButton.addEventListener("click",()=>{const open=mainNav.classList.toggle("open");menuButton.setAttribute("aria-expanded",String(open));});mainNav.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>{mainNav.classList.remove("open");menuButton.setAttribute("aria-expanded","false");}));}
const year=document.querySelector("#year");if(year)year.textContent=new Date().getFullYear();
const adminBootstrapForm=document.querySelector("#adminBootstrapForm");
if(adminBootstrapForm){
 fetch("/api/admin/bootstrap/status").then(r=>r.json()).then(data=>{if(data.available)adminBootstrapForm.hidden=false;}).catch(()=>{});
 adminBootstrapForm.addEventListener("submit",async event=>{
  event.preventDefault();const message=document.querySelector("#adminSetupMessage");message.textContent="Creating secure Admin account…";
  const code=document.querySelector("#adminSetupCode").value;
  try{
   const result=await api("/api/admin/bootstrap",{method:"POST",headers:{"X-Admin-Bootstrap-Token":code},body:JSON.stringify({mobile:document.querySelector("#adminMobile").value.trim(),password:document.querySelector("#adminPassword").value})});
   message.textContent=result.message;adminBootstrapForm.reset();adminBootstrapForm.hidden=true;
  }catch(error){message.textContent=error.message;}
 });
}
const loginForm=document.querySelector("#loginForm"),loginMessage=document.querySelector("#loginMessage"),dashboard=document.querySelector("#customerDashboard");
const accountPanel=document.querySelector("#account"),accountHomeMarker=document.createComment("account-panel-original-position");
if(accountPanel&&accountPanel.parentNode)accountPanel.parentNode.insertBefore(accountHomeMarker,accountPanel);
function arrangeAdminLayout(customer){
 if(!accountPanel)return;
 const heading=accountPanel.querySelector(":scope > div h2");
 if(customer.role==="admin"){
  if(heading)heading.textContent="Admin Dashboard";
  accountPanel.classList.add("admin-dashboard-top");
  const main=document.querySelector("main");
  if(main&&accountPanel.parentNode!==main)main.insertBefore(accountPanel,main.firstChild);
  else if(main&&accountPanel!==main.firstElementChild)main.insertBefore(accountPanel,main.firstChild);
 }else{
  if(heading)heading.textContent="My Account";
  accountPanel.classList.remove("admin-dashboard-top");
  if(accountHomeMarker.parentNode)accountHomeMarker.parentNode.insertBefore(accountPanel,accountHomeMarker.nextSibling);
 }
}
function csrf(){const item=document.cookie.split("; ").find(x=>x.startsWith("__Host-ppi_csrf="));return item?decodeURIComponent(item.split("=").slice(1).join("=")):"";}
async function api(path,options={}){const headers={"Content-Type":"application/json",...(options.headers||{})};if(options.method&&options.method!=="GET")headers["X-CSRF-Token"]=csrf();const response=await fetch(path,{...options,headers,credentials:"same-origin"});const data=await response.json().catch(()=>({error:"Server response समझ नहीं आया।"}));if(!response.ok)throw new Error(data.error||"Request असफल हुआ।");return data;}
function renderCustomerOrders(orders){
 const list=document.querySelector("#customerOrders");if(!list)return;list.replaceChildren();
 if(!orders.length){const empty=document.createElement("p");empty.textContent="अभी कोई ऑर्डर नहीं है।";list.append(empty);return;}
 for(const order of orders){const row=document.createElement("div");row.className="admin-fee-row";const info=document.createElement("span");info.textContent=order.service_code+" · "+order.description+" · Qty "+order.quantity+" · "+order.status;const amount=document.createElement("strong");amount.textContent=order.quoted_amount_paise===null||order.quoted_amount_paise===undefined?"Quote pending":"₹"+(order.quoted_amount_paise/100).toFixed(2);row.append(info,amount);list.append(row);}
}
async function refreshCustomerOrders(){
 const data=await api("/api/orders");document.querySelector("#orderCount").textContent=data.orders.length;renderCustomerOrders(data.orders);
}
function setupOrderForm(customer){
 const form=document.querySelector("#orderForm");if(!form)return;
 if(customer.role==="admin"){form.hidden=true;return;}
 form.hidden=false;
 form.onsubmit=async event=>{event.preventDefault();const button=form.querySelector("button[type=submit]"),status=document.querySelector("#orderStatus");button.disabled=true;status.textContent="ऑर्डर अनुरोध भेज रहे हैं…";
  try{const result=await api("/api/orders",{method:"POST",body:JSON.stringify({service_code:document.querySelector("#orderService").value,description:document.querySelector("#orderDescription").value.trim(),quantity:Number(document.querySelector("#orderQuantity").value)})});status.textContent=result.message;form.reset();document.querySelector("#orderQuantity").value="1";await refreshCustomerOrders();}
  catch(error){status.textContent=error.message;}finally{button.disabled=false;}
 };
}
async function setupAdminComplaintsPanel(customer){
 const panel=document.querySelector("#adminComplaintsPanel");if(!panel||customer.role!=="admin")return;
 panel.hidden=false;const message=document.querySelector("#adminComplaintsMessage"),list=document.querySelector("#adminComplaintsList");
 async function refresh(){
  message.textContent="Complaints लोड हो रही हैं…";const data=await api("/api/complaints");list.replaceChildren();
  if(!data.complaints.length){message.textContent="अभी कोई शिकायत नहीं है।";return;}
  message.textContent=data.complaints.length+" recent complaints";
  for(const complaint of data.complaints){
   const card=document.createElement("article");card.className="complaint-form";
   const heading=document.createElement("strong");heading.textContent=complaint.subject+" · "+complaint.mobile+" · "+complaint.status;
   const details=document.createElement("p");details.textContent=complaint.message;
   const select=document.createElement("select");for(const value of ["open","in_progress","resolved","closed"])select.add(new Option(value,value));select.value=complaint.status;
   const save=document.createElement("button");save.type="button";save.className="primary-button";save.textContent="Update status";
   const feedback=document.createElement("p");feedback.className="form-message";
   save.addEventListener("click",async()=>{save.disabled=true;feedback.textContent="Saving…";try{await api("/api/admin/complaints/"+complaint.id,{method:"PATCH",body:JSON.stringify({status:select.value})});feedback.textContent="Status update सुरक्षित हुआ।";await refresh();}catch(error){feedback.textContent=error.message;}finally{save.disabled=false;}});
   card.append(heading,details,select,save,feedback);list.append(card);
  }
 }
 await refresh();
}
async function setupAdminOrdersPanel(customer){
 const panel=document.querySelector("#adminOrdersPanel");if(!panel||customer.role!=="admin")return;
 panel.hidden=false;const message=document.querySelector("#adminOrdersMessage"),list=document.querySelector("#adminOrdersList");
 async function refresh(){
  message.textContent="Orders लोड हो रहे हैं…";const data=await api("/api/orders");list.replaceChildren();
  if(!data.orders.length){message.textContent="अभी कोई ऑर्डर नहीं है।";return;}
  message.textContent=data.orders.length+" recent orders";
  for(const order of data.orders){
   const card=document.createElement("article");card.className="complaint-form";
   const heading=document.createElement("strong");heading.textContent=order.service_code+" · "+order.mobile+" · "+order.status;
   const details=document.createElement("p");details.textContent=order.description+" · Quantity "+order.quantity;
   const quoteLabel=document.createElement("label");quoteLabel.textContent="Customer quote (₹)";
   const quote=document.createElement("input");quote.type="number";quote.min="0";quote.max="1000000";quote.step="0.01";quote.placeholder="Enter quote";quote.value=order.quoted_amount_paise===null||order.quoted_amount_paise===undefined?"":(order.quoted_amount_paise/100).toFixed(2);
   const statusLabel=document.createElement("label");statusLabel.textContent="Order status";
   const select=document.createElement("select");
   for(const value of ["received","processing","ready","completed","cancelled"])select.add(new Option(value,value));
   select.value=order.status;
   const save=document.createElement("button");save.type="button";save.className="primary-button";save.textContent="Save update";
   const feedback=document.createElement("p");feedback.className="form-message";
   save.addEventListener("click",async()=>{save.disabled=true;feedback.textContent="Saving…";try{
    const body={status:select.value};if(quote.value.trim()!==""){const rupees=Number(quote.value);if(!Number.isFinite(rupees)||rupees<0||rupees>1000000)throw new Error("Quote ₹0 से ₹10,00,000 के बीच रखें।");body.quoted_amount_paise=Math.round(rupees*100);}
    await api("/api/admin/orders/"+order.id,{method:"PATCH",body:JSON.stringify(body)});feedback.textContent="Order update सुरक्षित हुआ।";await refresh();
   }catch(error){feedback.textContent=error.message;}finally{save.disabled=false;}});
   card.append(heading,details,quoteLabel,quote,statusLabel,select,save,feedback);list.append(card);
  }
 }
 await refresh();
}
async function loadDashboard(customer){document.querySelector("#customerMobile").textContent=customer.mobile;const [wallet,orders,complaints]=await Promise.all([api("/api/wallet"),api("/api/orders"),api("/api/complaints")]);document.querySelector("#walletBalance").textContent="₹"+(wallet.balance_paise/100).toFixed(2);document.querySelector("#orderCount").textContent=orders.orders.length;document.querySelector("#complaintCount").textContent=complaints.complaints.length;renderCustomerOrders(orders.orders);dashboard.hidden=false;loginForm.hidden=true;arrangeAdminLayout(customer);setupOrderForm(customer);setupAdminOrdersPanel(customer);setupAdminComplaintsPanel(customer);setupPartnerPanel(customer);setupAdminWalletPanel(customer);}
if(loginForm){loginForm.addEventListener("submit",async event=>{event.preventDefault();loginMessage.textContent="लॉगिन जाँच रहे हैं…";const mobile=document.querySelector("#mobile").value.trim(),password=document.querySelector("#password").value;try{const result=await api("/api/login",{method:"POST",body:JSON.stringify({mobile,password})});await loadDashboard(result.customer);loginMessage.textContent="";document.querySelector("#password").value="";}catch(error){loginMessage.textContent=error.message;}});}

async function setupPartnerPanel(customer){
 const panel=document.querySelector("#partnerPanel");if(!panel)return;
 if(customer.role!=="admin"&&customer.partner_type!=="distributor")return;
 panel.hidden=false;
 const type=document.querySelector("#partnerType"),parent=document.querySelector("#partnerParent");
 if(customer.role!=="admin"){type.value="retailer";type.disabled=true;document.querySelector("#partnerHeading").textContent="My Retailers";document.querySelector("#partnerHelp").textContent="आप केवल अपने Distributor खाते के Retailers बना और manage कर सकते हैं।";parent.disabled=true;}
 else {document.querySelector("#partnerHeading").textContent="Admin — Distributors & Retailers";parent.required=false;type.addEventListener("change",()=>{parent.required=type.value==="retailer";});}
 async function refresh(){
  const data=await api("/api/partners");const list=document.querySelector("#partnerList");list.replaceChildren();
  const distributors=data.partners.filter(p=>p.partner_type==="distributor");
  parent.replaceChildren(new Option("No parent / choose later",""));
  for(const d of distributors)if(d.status==="active")parent.add(new Option(d.business_name+" ("+d.mobile+")",d.id));
  for(const p of data.partners){
   const row=document.createElement("div");row.className="dashboard-top";
   const info=document.createElement("span");info.textContent=p.partner_type.toUpperCase()+" · "+p.business_name+" · "+p.mobile+" · "+p.status;
   row.append(info);
   if(customer.role==="admin"||p.partner_type==="retailer"){
    const actions=document.createElement("span");
    for(const status of (p.status==="active"?["suspended","closed"]:p.status==="closed"?[]:["active","suspended"])){
     const b=document.createElement("button");b.type="button";b.className="secondary-button";b.textContent=status;
     b.addEventListener("click",async()=>{try{await api("/api/partners/"+p.id,{method:"PATCH",body:JSON.stringify({status})});await refresh();}catch(e){document.querySelector("#partnerStatus").textContent=e.message;}});actions.append(b);
    }row.append(actions);
   }
   list.append(row);
  }
 }
 await refresh();
 const form=document.querySelector("#partnerForm");form.onsubmit=async event=>{event.preventDefault();const status=document.querySelector("#partnerStatus");status.textContent="Saving…";
  try{const body={partner_type:type.value,mobile:document.querySelector("#partnerMobile").value.trim(),business_name:document.querySelector("#partnerBusiness").value.trim(),contact_person:document.querySelector("#partnerContact").value.trim()};if(type.value==="retailer"&&parent.value)body.parent_partner_id=parent.value;
   const result=await api("/api/partners",{method:"POST",body:JSON.stringify(body)});status.textContent=result.message;form.reset();if(customer.role!=="admin"){type.value="retailer";type.disabled=true;}await refresh();
  }catch(e){status.textContent=e.message;}
 };
}


async function setupAdminWalletPanel(customer){
 const panel=document.querySelector("#adminWalletPanel");if(!panel||customer.role!=="admin")return;
 panel.hidden=false;const message=document.querySelector("#adminWalletMessage");message.textContent="Admin wallet details लोड हो रहे हैं…";
 try{
  const data=await api("/api/admin/wallet");
  document.querySelector("#adminFeeValue").textContent="₹0.00";
  document.querySelector("#adminCustomerCount").textContent=String(data.customer_count);
  document.querySelector("#adminWalletTotal").textContent="₹"+(data.customer_wallet_total_paise/100).toFixed(2);
  const list=document.querySelector("#adminServiceFees");list.replaceChildren();
  for(const service of data.services){const row=document.createElement("div");row.className="admin-fee-row";const name=document.createElement("strong");name.textContent=service.display_name;const fee=document.createElement("span");fee.textContent="₹0.00";row.append(name,fee);list.append(row);}
  message.textContent="Admin service fees सफलतापूर्वक लोड हुए।";
 }catch(error){message.textContent=error.message;}
}

const logoutButton=document.querySelector("#logoutButton");if(logoutButton)logoutButton.addEventListener("click",async()=>{logoutButton.disabled=true;try{await api("/api/logout",{method:"POST",body:"{}"});dashboard.hidden=true;loginForm.hidden=false;arrangeAdminLayout({role:"customer"});}catch(error){alert(error.message);}finally{logoutButton.disabled=false;}});
const complaintForm=document.querySelector("#complaintForm");if(complaintForm)complaintForm.addEventListener("submit",async event=>{event.preventDefault();const status=document.querySelector("#complaintStatus");status.textContent="भेज रहे हैं…";try{await api("/api/complaints",{method:"POST",body:JSON.stringify({subject:document.querySelector("#complaintSubject").value,message:document.querySelector("#complaintMessage").value})});status.textContent="शिकायत दर्ज हो गई।";complaintForm.reset();const data=await api("/api/complaints");document.querySelector("#complaintCount").textContent=data.complaints.length;}catch(error){status.textContent=error.message;}});
(async()=>{try{const result=await api("/api/me");await loadDashboard(result.customer);}catch{}})();


// DiOTP-backed customer registration: OTP values are never stored by this portal.
const registrationForm=document.querySelector("#registrationForm");
if(registrationForm){
 let registrationChallenge=null, mobileAtSend=null, verified=false;
 const message=document.querySelector("#registrationMessage");
 const sendButton=document.querySelector("#sendRegOtp");
 const verifyButton=document.querySelector("#verifyRegOtp");
 const completeButton=document.querySelector("#completeReg");
 sendButton.addEventListener("click",async()=>{
  const mobile=document.querySelector("#regMobile").value.trim();
  if(!/^[6-9][0-9]{9}$/.test(mobile)){message.textContent="सही 10 अंकों का मोबाइल नंबर दर्ज करें।";return;}
  sendButton.disabled=true;message.textContent="OTP भेज रहे हैं…";
  try{
   const result=await api("/api/register/otp/send",{method:"POST",body:JSON.stringify({mobile})});
   registrationChallenge=result.challenge_id;mobileAtSend=mobile;verified=false;
   document.querySelector("#regOtpStep").hidden=false;document.querySelector("#regPasswordStep").hidden=true;
   message.textContent=result.message+" 30 सेकंड बाद ही दोबारा OTP माँग सकते हैं।";
  }catch(error){message.textContent=error.message;}
  finally{sendButton.disabled=false;}
 });
 verifyButton.addEventListener("click",async()=>{
  const code=document.querySelector("#regOtp").value.trim();
  if(!registrationChallenge){message.textContent="पहले OTP मँगाएँ।";return;}
  verifyButton.disabled=true;message.textContent="OTP सत्यापित कर रहे हैं…";
  try{
   const result=await api("/api/register/otp/verify",{method:"POST",body:JSON.stringify({challenge_id:registrationChallenge,code})});
   verified=true;document.querySelector("#regPasswordStep").hidden=false;message.textContent=result.message;
  }catch(error){message.textContent=error.message;}
  finally{verifyButton.disabled=false;}
 });
 completeButton.addEventListener("click",async()=>{
  const password=document.querySelector("#regPassword").value;
  if(!verified||!registrationChallenge){message.textContent="पहले मोबाइल OTP सत्यापित करें।";return;}
  if(password.length<12){message.textContent="पासवर्ड कम से कम 12 अक्षर का होना चाहिए।";return;}
  completeButton.disabled=true;message.textContent="अकाउंट बना रहे हैं…";
  try{
   const result=await api("/api/register/complete",{method:"POST",body:JSON.stringify({challenge_id:registrationChallenge,password})});
   message.textContent=result.message+" अब Login करें।";registrationForm.reset();registrationChallenge=null;mobileAtSend=null;verified=false;
   document.querySelector("#regOtpStep").hidden=true;document.querySelector("#regPasswordStep").hidden=true;
  }catch(error){message.textContent=error.message;}
  finally{completeButton.disabled=false;}
 });
 document.querySelector("#regMobile").addEventListener("input",()=>{
  const current=document.querySelector("#regMobile").value.trim();
  if(mobileAtSend&&current!==mobileAtSend){registrationChallenge=null;verified=false;document.querySelector("#regOtpStep").hidden=true;document.querySelector("#regPasswordStep").hidden=true;message.textContent="मोबाइल नंबर बदल गया। नया OTP मँगाएँ।";}
 });
}

const panLookupForm=document.querySelector("#panLookupForm");
if(panLookupForm){
 panLookupForm.addEventListener("submit",async event=>{
  event.preventDefault();
  const status=document.querySelector("#panLookupStatus"), result=document.querySelector("#panLookupResult");
  const aadhaar=document.querySelector("#panAadhaar").value.trim();
  result.hidden=true;result.textContent="";
  if(!/^\d{12}$/.test(aadhaar)){status.textContent="12 अंकों का सही Aadhaar नंबर दर्ज करें।";return;}
  if(!document.querySelector("#panLookupConsent").checked){status.textContent="पहले अपनी सहमति दें।";return;}
  const button=panLookupForm.querySelector("button[type=submit]");button.disabled=true;status.textContent="अधिकृत प्रदाता से lookup जाँच रहे हैं…";
  try{
   const data=await api("/api/pan/aadhaar-lookup",{method:"POST",body:JSON.stringify({aadhaar,consent:true})});
   result.textContent="PAN Number: "+data.pan_number;result.hidden=false;status.textContent="Lookup सफल रहा।";
  }catch(error){status.textContent=error.message;}
  finally{document.querySelector("#panAadhaar").value="";button.disabled=false;}
 });
}
