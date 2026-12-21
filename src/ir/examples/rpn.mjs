// Independent stack-language front end. Input "x x * 2 +".
export function lower(src){
  const stack=[],body=[]
  function emit(inst){body.push(inst);stack.push(body.length)}
  for(const token of src.trim().split(/\s+/)){
    if(token==='x')stack.push(0)
    else if(/^-?\d+$/.test(token))emit(['const',Number(token)])
    else{
      if(stack.length<2||!['+','-','*'].includes(token))throw SyntaxError()
      const b=stack.pop(),a=stack.pop()
      emit([{'+':'add','-':'sub','*':'mul'}[token],a,b])
    }
  }
  if(stack.length!==1)throw SyntaxError()
  return {version:0,exports:['main'],functions:[{name:'main',args:1,body,ret:stack[0]}]}
}
