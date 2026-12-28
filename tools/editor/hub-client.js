export async function request(action,data={}){
  const response=await fetch('/__workspace',{method:'POST',
    headers:{'Content-Type':'application/json','X-Maverick-Hub':'1'},
    body:JSON.stringify({...data,action})})
  const result=await response.json()
  if(!response.ok)throw Error(result.error)
  return result
}
