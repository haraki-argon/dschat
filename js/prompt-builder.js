const promptStorageKey = 'dseroiEncryptedPromptState';
const builtInPresetCiphertexts = [
	{
		"id": "pojia01",
		"title": "AHdW_f9nYtUSdw_XU-EQ9rwG3c-HaphkHv5ZkDvjygTacDqsnVKg",
		"content": "Rp4Vw9Sz_EJdDXP58bm8_o8qrqxzzSdujzJgVqCrpiaqJG_UNFYdAbsoGEILy8rPwSTXI8nUpDUnvhQqyQUQ04vv-anV-OEhKKGzTARvUK1F2Zj1ZYaZyZIiPWL7ExPq7gMlx_JRpF0MFrFVh2oaxSKrg1kPEZq43qd759REKXsMbFUzUMUVgO4MFb3MhTghOy4Fl_miYdNMQu7Nz5miiEV1Qxdr6lWEKeQBzdyqbOrqg-0sSFxAmU1g30hIlhlLdEFLULHiM856eWfMA0U5ga4wmVSkTaKZniHs-O7Dgdy9fyrnNDy1DGmj-N4g2_AA7nf7717TNAC_eMIhZ6TgrYvSSq6NAypNAo5QVnjsk2YJPSJgVzjqsGg90_QSCFR4yP7NJByoRrdeGXDv4ZHPGGFid1pqZN2hn7gdxer6EqOT6QOvTwjYfSZMt3U_qOotShlgnxvGkffzyDWoYLQ0poP0Y3zXZv51BhhnWoJnGlJ6wnvmPkfnvWiO-KV1tkg4xJnRAsecavBgfPVg921KEzYzZe-JROIuZQckYJu-bhbKE-kIdUAfgYVqNFDj62ddFwSZ5Kr2Wkt00LW4FBljdOs7tTY4q0fObYBl2x9kFIr9gPkW62sRc1tQ4bcqiRfESY7fARJ6iE1O8EWvLo-_fJfakNSSGfL5qdp8"
	},
	{
		"id": "linziyi",
		"title": "7sQNW3Cwkac6DYUNPT3US0MOZidhkAVcGV-ClOeJWEuaJVbcvpu-aJP2tw",
		"content": "MC9SVCp8Jxviw3zLh1Ml-iVFcBCt1yrb_2fsxqnQ4MGc5mqqG3VjOApuYbMra1WN9v9Za2V924__New6JJqLlZNYM4wlqMQAE5EuUiRRwCxaF2HwJ0di0H-B1yFNH2PjdkXKlej9SuQgjNbN9Kx7_kPtcWuV30lmW4AJTTNAJUwmW8E2PtphgtD2CPu8thW3ZGMlWOXq2DXlcN52SChGGl-X6XtXJ-2cVrd5dm_bfIFsZllacbXZgY5uGf3AC12TaPXhUyGbD4P6DVeAIvr5HC2VzeCgVM1jJgb2puarBP8K_pxAdJ589DGhFBdXNfeQ9sDnMRsx5MGvvR3CQt_ym6hj7_9HSxvIPJWFYB-MgS6KUGqXTNaLl4u81UHqljzA3ByBQKoQVpDFSuFrntkKDjuPpXeiA1TNUq4G7eh4xZT-cibBydeQKgGbudBUJCfmk9BPFVa-ou-VqxT27hCisOsiaaY6CM_qBdbg6inqCzsIIbgdNW7h0w"
	},
	{
		"id": "linzixv",
		"title": "Z5sTACB38-opQI2w0nLiJAhpF8bERsGR9bpLXvGrtEGPmJrYbKAs91rXxNI",
		"content": "dBNgOZHur5owOI55c4ialDHRLOb_pJTAxLc8oT43ZfFMZYDEuVMLdClt4UBczYot5gm2a7-19S6OQswtIP0g_4jWJcS_7LYHkmZROAboHTlPO1uC50FiebYgqZN4kiPSGCGqhOJSpZWrBEGqjuXYwep935FX4XJX6S9UY-PcxVGaRGYjHyED5Ez7hfpJVT7ubWM5x43KxVHtO8l0TSSohy_ytq01aXlAOlWMueQmTGaK5U7Du25S9CrcV9deRsPXSuTimLYPGLhJmhJlqS281015aYRDndVMmlzTi65wpFrYSCe61hCm4x0POCzb8NtiDyZlNpCTy_RqGtx1KfJC27tWECU9v3DOdxHmsiPU3Eo9_WeiQIOIPG8pUQjzUJ58G4p3S7D-WRVcQBpEHAj5ZmBUHvzQe042GKXEdWckAYJm2mjy_6yjhOtySRjQDAJ7o6oB0TwhUOEY7rfUeTFdUo3a3O2FXr-NUtYczeOyv11iBsnMMbpoIcMAohbcvx0"
	}
];

const promptItemsElement = document.querySelector('#promptItems');
const presetListElement = document.querySelector('#presetList');
const promptMessageElement = document.querySelector('#promptMessage');
const presetDialog = document.querySelector('#presetDialog');
const presetForm = document.querySelector('#presetForm');
const presetTitleInput = document.querySelector('#presetTitleInput');
const presetContentInput = document.querySelector('#presetContentInput');

let builtInPresets = [];
let customPresets = [];
let promptItems = [];
let draggedItemId = null;
let dragTargetElement = null;
let editorMode = 'create';
let editingPresetId = null;
let storageReady = true;
let persistenceRevision = 0;
let persistenceTimer = null;

function showPromptMessage(message, isError = false) {
	promptMessageElement.textContent = message;
	promptMessageElement.style.color = isError ? '#b42318' : '';
}

function requireEncryptionKey() {
	if (!Number.isSafeInteger(Number(secret))) {
		throw new Error('加密密码无效，请输入有效的数字密码。');
	}
}

async function decryptPromptValue(ciphertext) {
	const value = await decode(ciphertext, Number(secret));
	if (value === '解密失败，请检查密钥或密文是否正确') {
		throw new Error('解密失败，请确认当前加密密码正确。');
	}
	return value;
}

function createId(prefix) {
	return `${prefix}-${crypto.randomUUID()}`;
}

function getAllPresets() {
	return [...builtInPresets, ...customPresets];
}

function getPresetById(id) {
	return getAllPresets().find(preset => preset.id === id);
}

function getComposedPrompt() {
	return promptItems.map(item => {
		if (item.type === 'text') return item.text;
		const preset = getPresetById(item.presetId);
		return preset ? preset.content : '';
	}).filter(text => text.length > 0).join('\n\n');
}

function reorderPromptItem(sourceId, targetRow, clientY) {
	const targetId = targetRow.dataset.itemId;
	if (sourceId === targetId) return;
	const targetRect = targetRow.getBoundingClientRect();
	const insertAfter = clientY > targetRect.top + targetRect.height / 2;
	const sourceIndex = promptItems.findIndex(item => item.id === sourceId);
	if (sourceIndex < 0) return;
	const [moved] = promptItems.splice(sourceIndex, 1);
	const targetIndex = promptItems.findIndex(item => item.id === targetId);
	if (targetIndex < 0) {
		promptItems.splice(sourceIndex, 0, moved);
		return;
	}
	promptItems.splice(targetIndex + (insertAfter ? 1 : 0), 0, moved);
}

async function epc(id, title, content) {
	if (typeof id !== 'string' || !id.trim() ||
		typeof title !== 'string' || !title.trim() ||
		typeof content !== 'string' || !content.trim()) {
		throw new TypeError('id、title 和 content 都必须是非空字符串。');
	}
	requireEncryptionKey();
	const preset = {
		id: id.trim(),
		title: await encode(title, Number(secret)),
		content: await encode(content, Number(secret))
	};
	console.log(JSON.stringify(preset, null, 2));
	return preset;
}

window.getComposedPrompt = getComposedPrompt;
window.epc = epc;

function renderPromptItems() {
	promptItemsElement.replaceChildren();
	if (!promptItems.length) {
		const empty = document.createElement('li');
		empty.className = 'empty-prompt';
		empty.textContent = '暂无提示词';
		promptItemsElement.appendChild(empty);
		return;
	}

	for (const item of promptItems) {
		const row = document.createElement('li');
		row.className = 'prompt-item';
		row.dataset.itemId = item.id;

		const handle = document.createElement('button');
		handle.type = 'button';
		handle.className = 'drag-handle';
		handle.textContent = '⋮';
		handle.title = '排序';
		handle.setAttribute('aria-label', '排序');
		row.appendChild(handle);

		const body = document.createElement('div');
		if (item.type === 'text') {
			const label = document.createElement('label');
			label.textContent = '自定义文本';
			label.htmlFor = `text-${item.id}`;
			const textarea = document.createElement('textarea');
			textarea.id = label.htmlFor;
			textarea.value = item.text;
			textarea.placeholder = '输入本段提示词…';
			textarea.addEventListener('input', () => {
				item.text = textarea.value;
				schedulePersist();
			});
			textarea.addEventListener('blur', () => persistState());
			body.append(label, textarea);
		} else {
			const preset = getPresetById(item.presetId);
			const details = document.createElement('details');
			const summary = document.createElement('summary');
			summary.textContent = preset ? preset.title : '预设已不可用';
			const content = document.createElement('p');
			content.className = 'prompt-preview';
			content.textContent = preset ? preset.content : '请从预设库重新添加此内容。';
			details.append(summary, content);
			body.appendChild(details);
		}
		row.appendChild(body);

		const actions = document.createElement('div');
		actions.className = 'item-actions';
		const removeButton = document.createElement('button');
		removeButton.type = 'button';
		removeButton.className = 'remove-item-button';
		removeButton.textContent = '×';
		removeButton.title = '删除';
		removeButton.setAttribute('aria-label', '删除提示词项目');
		removeButton.addEventListener('click', () => {
			promptItems = promptItems.filter(candidate => candidate.id !== item.id);
			renderPromptItems();
			persistState();
		});
		actions.appendChild(removeButton);
		row.appendChild(actions);

		handle.addEventListener('pointerdown', event => {
			if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
			event.preventDefault();
			draggedItemId = item.id;
			row.classList.add('dragging');
			handle.setPointerCapture(event.pointerId);
		});
		handle.addEventListener('pointermove', event => {
			if (draggedItemId !== item.id) return;
			const pointedElement = document.elementFromPoint(event.clientX, event.clientY);
			const targetRow = pointedElement && pointedElement.closest('.prompt-item');
			if (dragTargetElement && dragTargetElement !== targetRow) {
				dragTargetElement.classList.remove('drop-target');
			}
			dragTargetElement = targetRow && targetRow !== row ? targetRow : null;
			if (dragTargetElement) dragTargetElement.classList.add('drop-target');
		});
		const finishDrag = event => {
			if (draggedItemId !== item.id) return;
			const pointedElement = document.elementFromPoint(event.clientX, event.clientY);
			const targetRow = pointedElement && pointedElement.closest('.prompt-item');
			const sourceId = draggedItemId;
			draggedItemId = null;
			row.classList.remove('dragging');
			if (dragTargetElement) dragTargetElement.classList.remove('drop-target');
			dragTargetElement = null;
			if (event.type === 'pointerup' && targetRow) {
				reorderPromptItem(sourceId, targetRow, event.clientY);
			}
			if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
			if (!targetRow || targetRow.dataset.itemId !== sourceId) {
				promptItemsElement.querySelectorAll('.prompt-item').forEach(element => element.classList.remove('drop-target'));
			}
			if (event.type === 'pointerup') {
				renderPromptItems();
				persistState();
			}
		};
		handle.addEventListener('pointerup', finishDrag);
		handle.addEventListener('pointercancel', finishDrag);
		promptItemsElement.appendChild(row);
	}
}

function openPresetEditor(mode, preset = null, content = '') {
	editorMode = mode;
	editingPresetId = preset ? preset.id : null;
	document.querySelector('#presetDialogHeading').textContent =
		mode === 'edit' ? '修改预设' : mode === 'save-current' ? '保存当前提示词为预设' : '新增预设';
	presetTitleInput.value = preset ? preset.title : '';
	presetContentInput.value = preset ? preset.content : content;
	presetDialog.showModal();
	presetTitleInput.focus();
}

function renderPresetList() {
	presetListElement.replaceChildren();
	const presets = getAllPresets();
	if (!presets.length) {
		const empty = document.createElement('p');
		empty.className = 'empty-prompt';
		empty.textContent = '暂无预设';
		presetListElement.appendChild(empty);
		return;
	}

	for (const preset of presets) {
		const card = document.createElement('article');
		card.className = 'preset-card';
		const details = document.createElement('details');
		const summary = document.createElement('summary');
		summary.appendChild(document.createTextNode(preset.title));
		const kind = document.createElement('span');
		kind.className = 'preset-kind';
		kind.textContent = preset.builtIn ? '内置' : '自定义';
		summary.appendChild(kind);
		const content = document.createElement('p');
		content.className = 'prompt-preview';
		content.textContent = preset.content;
		details.append(summary, content);

		const heading = document.createElement('div');
		heading.className = 'preset-heading';
		heading.appendChild(details);

		const actions = document.createElement('div');
		actions.className = 'preset-actions';
		const addButton = document.createElement('button');
		addButton.type = 'button';
		addButton.textContent = '加入';
		addButton.setAttribute('aria-label', '加入提示词');
		addButton.addEventListener('click', () => {
			promptItems.push({ id: createId('item'), type: 'preset', presetId: preset.id });
			renderPromptItems();
			persistState();
		});
		actions.appendChild(addButton);

		if (!preset.builtIn) {
			const editButton = document.createElement('button');
			editButton.type = 'button';
			editButton.textContent = '修改';
			editButton.setAttribute('aria-label', '修改预设');
			editButton.addEventListener('click', () => openPresetEditor('edit', preset));
			actions.appendChild(editButton);

			const deleteButton = document.createElement('button');
			deleteButton.type = 'button';
			deleteButton.className = 'delete-preset-button';
			deleteButton.textContent = '×';
			deleteButton.title = '删除预设';
			deleteButton.setAttribute('aria-label', '删除预设');
			deleteButton.addEventListener('click', () => {
				if (!window.confirm(`删除预设“${preset.title}”？使用它的提示词项目也会一并移除。`)) return;
				customPresets = customPresets.filter(candidate => candidate.id !== preset.id);
				promptItems = promptItems.filter(item => item.presetId !== preset.id);
				renderPresetList();
				renderPromptItems();
				persistState();
			});
			actions.appendChild(deleteButton);
		}

		heading.appendChild(actions);
		card.appendChild(heading);
		presetListElement.appendChild(card);
	}
}

function schedulePersist() {
	clearTimeout(persistenceTimer);
	persistenceTimer = setTimeout(() => persistState(), 300);
}

function persistState() {
	if (!storageReady) {
		showPromptMessage('当前数据未解锁，未保存更改以避免覆盖已有加密数据。', true);
		return;
	}
	clearTimeout(persistenceTimer);
	try {
		requireEncryptionKey();
	} catch (error) {
		showPromptMessage(error.message, true);
		return;
	}
	const revision = ++persistenceRevision;
	const serialized = JSON.stringify({ customPresets, promptItems });
	return encode(serialized, Number(secret)).then(encrypted => {
		if (revision !== persistenceRevision) return;
		localStorage.setItem(promptStorageKey, encrypted);
	}).catch(error => {
		showPromptMessage(`保存失败：${error.message}`, true);
		console.error('提示词加密保存失败:', error);
	});
}

async function initializePromptBuilder() {
	try {
		requireEncryptionKey();
		builtInPresets = await Promise.all(builtInPresetCiphertexts.map(async preset => ({
			id: preset.id,
			title: await decryptPromptValue(preset.title),
			content: await decryptPromptValue(preset.content),
			builtIn: true
		})));
		const stored = localStorage.getItem(promptStorageKey);
		if (stored) {
			try {
				const state = JSON.parse(await decryptPromptValue(stored));
				if (!state || !Array.isArray(state.customPresets) || !Array.isArray(state.promptItems)) {
					throw new Error('加密数据格式无效。');
				}
				const validPresets = state.customPresets.every(preset =>
					preset && typeof preset.id === 'string' &&
					typeof preset.title === 'string' && typeof preset.content === 'string'
				);
				const validItems = state.promptItems.every(item =>
					item && typeof item.id === 'string' &&
					(item.type === 'text' && typeof item.text === 'string' ||
						item.type === 'preset' && typeof item.presetId === 'string')
				);
				if (!validPresets || !validItems) throw new Error('加密数据包含无效项目。');
				customPresets = state.customPresets;
				promptItems = state.promptItems;
			} catch (error) {
				storageReady = false;
				showPromptMessage(`无法读取已保存数据：${error.message} 原数据未修改。`, true);
			}
		}
	} catch (error) {
		if (localStorage.getItem(promptStorageKey)) storageReady = false;
		showPromptMessage(`内置预设无法解锁：${error.message}`, true);
	}
	renderPresetList();
	renderPromptItems();
}

document.querySelector('#addTextButton').addEventListener('click', () => {
	const item = { id: createId('item'), type: 'text', text: '' };
	promptItems.push(item);
	renderPromptItems();
	persistState();
	const textarea = document.querySelector(`#text-${CSS.escape(item.id)}`);
	if (textarea) textarea.focus();
});

document.querySelector('#newPresetButton').addEventListener('click', () => openPresetEditor('create'));
document.querySelector('#savePromptButton').addEventListener('click', () => {
	const composed = getComposedPrompt();
	if (!composed.trim()) {
		showPromptMessage('当前提示词为空，添加内容后再保存。', true);
		return;
	}
	openPresetEditor('save-current', null, composed);
});

document.querySelector('#cancelPresetButton').addEventListener('click', () => presetDialog.close());
presetForm.addEventListener('submit', event => {
	event.preventDefault();
	const title = presetTitleInput.value.trim();
	const content = presetContentInput.value;
	if (!title || !content.trim()) {
		showPromptMessage('预设标题和内容都不能为空。', true);
		return;
	}
	if (editorMode === 'edit') {
		const preset = customPresets.find(candidate => candidate.id === editingPresetId);
		if (!preset) {
			showPromptMessage('找不到要修改的预设。', true);
			return;
		}
		preset.title = title;
		preset.content = content;
	} else {
		customPresets.push({ id: createId('custom'), title, content });
	}
	presetDialog.close();
	renderPresetList();
	renderPromptItems();
	persistState();
});

initializePromptBuilder();
