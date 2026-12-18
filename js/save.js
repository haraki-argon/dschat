function saveText(text) {
  const blob = new Blob([text], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `dseroi${Date.now()}.txt`;
  a.click();
  URL.revokeObjectURL(a.href);
}
function save(){
	let promptInput = document.querySelector("#user textarea");
	let s1 = typeof window.getComposedPrompt === 'function'
		? window.getComposedPrompt()
		: promptInput.value;
	let s2 = typeof latestGeneratedContent === 'string'
		? latestGeneratedContent
		: document.querySelector("#user #content").innerText;
	saveText(s1+"\n——————\n"+s2)
}