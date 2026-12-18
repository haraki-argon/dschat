let elem = document.querySelector("#content")
let isSubmitting = false;
let statusAnimationTimer = null;
let latestProgress = null;
let statusDots = 1;
let requestStartedAt = 0;
let waitTimer = null;
let submissionId = 0;
const waitHistoryKey = 'deepseekWaitDurations';
const personNamesKey = 'deepseekPersonNames';
const dialogueFontKey = 'deepseekDialogueFont';
let latestGeneratedContent = '';

const outputDialog = document.querySelector("#outputDialog");
const outputStopButton = document.querySelector("#outputStopButton");
const viewOutputButton = document.querySelector("#viewOutputButton");

const personNamesInput = document.querySelector("#personNames");
const dialogueFontInput = document.querySelector("#dialogueFont");

const useEncryptedPreferences = document.body.dataset.promptBuilder === 'true';
const encryptedPersonNamesKey = `${personNamesKey}Encrypted`;
const encryptedDialogueFontKey = `${dialogueFontKey}Encrypted`;
const preferenceRevisions = new Map();

async function loadPersonalizationPreferences() {
	if (!useEncryptedPreferences) {
		personNamesInput.value = localStorage.getItem(personNamesKey) || '';
		dialogueFontInput.value = localStorage.getItem(dialogueFontKey) || '';
		return;
	}

	try {
		const [encryptedNames, encryptedFont] = [
			localStorage.getItem(encryptedPersonNamesKey),
			localStorage.getItem(encryptedDialogueFontKey)
		];
		const legacyNames = localStorage.getItem(personNamesKey);
		const legacyFont = localStorage.getItem(dialogueFontKey);
		if (encryptedNames) personNamesInput.value = await decode(encryptedNames, secret);
		else if (legacyNames) personNamesInput.value = legacyNames;
		if (encryptedFont) dialogueFontInput.value = await decode(encryptedFont, secret);
		else if (legacyFont) dialogueFontInput.value = legacyFont;
		if (personNamesInput.value.startsWith('解密失败') || dialogueFontInput.value.startsWith('解密失败')) {
			throw new Error('个人设置解密失败，请检查加密密码。');
		}
		if ((!encryptedNames && legacyNames) || (!encryptedFont && legacyFont)) {
			const [savedNames, savedFont] = await Promise.all([
				encode(personNamesInput.value, secret),
				encode(dialogueFontInput.value, secret)
			]);
			localStorage.setItem(encryptedPersonNamesKey, savedNames);
			localStorage.setItem(encryptedDialogueFontKey, savedFont);
			localStorage.removeItem(personNamesKey);
			localStorage.removeItem(dialogueFontKey);
		} else {
			localStorage.removeItem(personNamesKey);
			localStorage.removeItem(dialogueFontKey);
		}
		renderFormattedContent(latestGeneratedContent);
	} catch (error) {
		document.querySelector("#requestStatus").textContent = `个人设置读取失败：${error.message}`;
		console.error('个人设置解密失败:', error);
	}
}

function savePersonalizationPreference(key, value) {
	if (!useEncryptedPreferences) {
		localStorage.setItem(key, value);
		return;
	}
	const encryptedKey = key === personNamesKey ? encryptedPersonNamesKey : encryptedDialogueFontKey;
	const revision = (preferenceRevisions.get(encryptedKey) || 0) + 1;
	preferenceRevisions.set(encryptedKey, revision);
	encode(value, secret).then(encrypted => {
		if (preferenceRevisions.get(encryptedKey) === revision) {
			localStorage.setItem(encryptedKey, encrypted);
		}
	}).catch(error => {
		document.querySelector("#requestStatus").textContent = `个人设置保存失败：${error.message}`;
		console.error('个人设置加密保存失败:', error);
	});
}

loadPersonalizationPreferences();

personNamesInput.addEventListener('input', () => {
	savePersonalizationPreference(personNamesKey, personNamesInput.value);
	renderFormattedContent(latestGeneratedContent);
});

dialogueFontInput.addEventListener('input', () => {
	savePersonalizationPreference(dialogueFontKey, dialogueFontInput.value);
	renderFormattedContent(latestGeneratedContent);
});

function escapeRegExp(text) {
	return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hexToRgba(hex, alpha) {
	let value = hex.replace('#', '');
	if (value.length === 3) {
		value = value.split('').map(character => character + character).join('');
	}
	let red = parseInt(value.slice(0, 2), 16);
	let green = parseInt(value.slice(2, 4), 16);
	let blue = parseInt(value.slice(4, 6), 16);
	return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function appendNameHighlights(container, text) {
	let names = [...new Set(
		personNamesInput.value.split(',')
			.map(name => name.trim())
			.filter(Boolean)
	)].sort((a, b) => b.length - a.length);

	if (!names.length) {
		container.appendChild(document.createTextNode(text));
		return;
	}

	let pattern = new RegExp(names.map(escapeRegExp).join('|'), 'g');
	let lastIndex = 0;
	let match;
	while ((match = pattern.exec(text)) !== null) {
		if (match.index > lastIndex) {
			container.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
		}
		let mark = document.createElement('mark');
		let nameIndex = names.indexOf(match[0]);
		let colors = ['#ffdb65', '#92fbd4', '#97cbff', '#ffb3da', '#cc99ff', '#ffb98a'];
		mark.className = 'person-highlight';
		let highlightColor = colors[nameIndex % colors.length];
		mark.style.background = `linear-gradient(to bottom, transparent 78%, ${hexToRgba(highlightColor, 0.34)} 78%, ${hexToRgba(highlightColor, 0.34)} 100%)`;
		mark.textContent = match[0];
		container.appendChild(mark);
		lastIndex = pattern.lastIndex;
	}
	if (lastIndex < text.length) {
		container.appendChild(document.createTextNode(text.slice(lastIndex)));
	}
}

function appendMarkdownText(container, text) {
	text.split('\n').forEach((line, index) => {
		if (index > 0) container.appendChild(document.createElement('br'));
		if (line) container.appendChild(document.createTextNode(line));
	});
}

function getSafeMarkdownHref(href) {
	if (/^[a-z][a-z0-9+.-]*:/i.test(href)) {
		try {
			let url = new URL(href);
			return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.href : null;
		} catch (error) {
			return null;
		}
	}
	return href.startsWith('//') ? null : href;
}

function renderInlineMarkdown(container, text) {
	const pattern = /(`+)([^`]+?)\1|\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)|(\*\*|__)(.+?)\6|~~(.+?)~~|(\*|_)(.+?)\9/g;
	let lastIndex = 0;
	let match;
	while ((match = pattern.exec(text)) !== null) {
		appendMarkdownText(container, text.slice(lastIndex, match.index));
		if (match[1]) {
			let code = document.createElement('code');
			code.textContent = match[2];
			container.appendChild(code);
		} else if (match[3]) {
			let href = getSafeMarkdownHref(match[4]);
			if (!href) {
				appendMarkdownText(container, match[0]);
			} else {
				let link = document.createElement('a');
				link.href = href;
				link.rel = 'noopener noreferrer';
				link.target = '_blank';
				if (match[5]) link.title = match[5];
				renderInlineMarkdown(link, match[3]);
				container.appendChild(link);
			}
		} else if (match[6]) {
			let strong = document.createElement('strong');
			renderInlineMarkdown(strong, match[7]);
			container.appendChild(strong);
		} else if (match[8]) {
			let deletion = document.createElement('del');
			renderInlineMarkdown(deletion, match[8]);
			container.appendChild(deletion);
		} else {
			let emphasis = document.createElement('em');
			renderInlineMarkdown(emphasis, match[10]);
			container.appendChild(emphasis);
		}
		lastIndex = pattern.lastIndex;
	}
	appendMarkdownText(container, text.slice(lastIndex));
}

function getMarkdownTableCells(line) {
	return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(cell => cell.trim());
}

function hasMarkdownTable(lines, index) {
	if (index + 1 >= lines.length || !lines[index].includes('|') || !lines[index + 1].includes('|')) return false;
	let header = getMarkdownTableCells(lines[index]);
	let separators = getMarkdownTableCells(lines[index + 1]);
	return header.length === separators.length && separators.every(cell => /^:?-{3,}:?$/.test(cell));
}

function isMarkdownBlockStart(lines, index) {
	let line = lines[index];
	return !line.trim() ||
		/^ {0,3}(?:`{3,}|~{3,}|#{1,6}\s|>)/.test(line) ||
		/^ {0,3}(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,})$/.test(line) ||
		/^ {0,3}(?:[-+*]\s+|\d+[.)]\s+)/.test(line) ||
		hasMarkdownTable(lines, index);
}

function renderMarkdownBlocks(container, markdown) {
	let lines = markdown.replace(/\r\n?/g, '\n').split('\n');
	let index = 0;
	while (index < lines.length) {
		if (!lines[index].trim()) {
			index++;
			continue;
		}

		let fence = lines[index].match(/^ {0,3}(`{3,}|~{3,})\s*([A-Za-z0-9_+-]*)/);
		if (fence) {
			index++;
			let codeLines = [];
			let closingFence = new RegExp(`^ {0,3}${fence[1][0]}{${fence[1].length},}\\s*$`);
			while (index < lines.length && !closingFence.test(lines[index])) {
				codeLines.push(lines[index++]);
			}
			if (index < lines.length) index++;
			let pre = document.createElement('pre');
			let code = document.createElement('code');
			if (fence[2] && /^[A-Za-z0-9_+-]+$/.test(fence[2])) code.className = `language-${fence[2]}`;
			code.textContent = codeLines.join('\n');
			pre.appendChild(code);
			container.appendChild(pre);
			continue;
		}

		if (hasMarkdownTable(lines, index)) {
			let headerCells = getMarkdownTableCells(lines[index++]);
			let separators = getMarkdownTableCells(lines[index++]);
			let table = document.createElement('table');
			let head = document.createElement('thead');
			let headerRow = document.createElement('tr');
			let alignments = separators.map(cell => cell.startsWith(':') && cell.endsWith(':')
				? 'center'
				: cell.endsWith(':') ? 'right' : 'left');
			headerCells.forEach((value, cellIndex) => {
				let cell = document.createElement('th');
				cell.style.textAlign = alignments[cellIndex];
				renderInlineMarkdown(cell, value);
				headerRow.appendChild(cell);
			});
			head.appendChild(headerRow);
			table.appendChild(head);
			let body = document.createElement('tbody');
			while (index < lines.length && lines[index].includes('|') && lines[index].trim()) {
				let values = getMarkdownTableCells(lines[index++]);
				let row = document.createElement('tr');
				headerCells.forEach((_, cellIndex) => {
					let cell = document.createElement('td');
					cell.style.textAlign = alignments[cellIndex];
					renderInlineMarkdown(cell, values[cellIndex] || '');
					row.appendChild(cell);
				});
				body.appendChild(row);
			}
			table.appendChild(body);
			container.appendChild(table);
			continue;
		}

		let heading = lines[index].match(/^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
		if (heading) {
			let element = document.createElement(`h${heading[1].length}`);
			renderInlineMarkdown(element, heading[2]);
			container.appendChild(element);
			index++;
			continue;
		}

		if (/^ {0,3}(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,})$/.test(lines[index])) {
			container.appendChild(document.createElement('hr'));
			index++;
			continue;
		}

		if (/^ {0,3}>/.test(lines[index])) {
			let quotedLines = [];
			while (index < lines.length && /^ {0,3}>/.test(lines[index])) {
				quotedLines.push(lines[index++].replace(/^ {0,3}>\s?/, ''));
			}
			let quote = document.createElement('blockquote');
			renderMarkdownBlocks(quote, quotedLines.join('\n'));
			container.appendChild(quote);
			continue;
		}

		let unordered = lines[index].match(/^ {0,3}([-+*])\s+(.+)$/);
		let ordered = lines[index].match(/^ {0,3}(\d+)[.)]\s+(.+)$/);
		if (unordered || ordered) {
			let list = document.createElement(ordered ? 'ol' : 'ul');
			if (ordered && Number(ordered[1]) !== 1) list.start = Number(ordered[1]);
			while (index < lines.length) {
				let item = lines[index].match(ordered ? /^ {0,3}\d+[.)]\s+(.+)$/ : /^ {0,3}[-+*]\s+(.+)$/);
				if (!item) break;
				let listItem = document.createElement('li');
				renderInlineMarkdown(listItem, item[1]);
				list.appendChild(listItem);
				index++;
			}
			container.appendChild(list);
			continue;
		}

		let paragraphLines = [];
		while (index < lines.length && !isMarkdownBlockStart(lines, index)) {
			paragraphLines.push(lines[index++]);
		}
		if (!paragraphLines.length) paragraphLines.push(lines[index++]);
		let paragraph = document.createElement('p');
		renderInlineMarkdown(paragraph, paragraphLines.join('\n'));
		container.appendChild(paragraph);
	}
}

function appendOutputHighlights(container, text) {
	let dialoguePattern = /[“][^”]*[”]|[「][^」]*[」]/g;
	let lastIndex = 0;
	let match;
	while ((match = dialoguePattern.exec(text)) !== null) {
		if (match.index > lastIndex) appendNameHighlights(container, text.slice(lastIndex, match.index));
		let dialogue = document.createElement('span');
		dialogue.className = 'dialogue-highlight';
		if (dialogueFontInput.value.trim()) dialogue.style.fontFamily = dialogueFontInput.value.trim();
		appendNameHighlights(dialogue, match[0]);
		container.appendChild(dialogue);
		lastIndex = dialoguePattern.lastIndex;
	}
	if (lastIndex < text.length) appendNameHighlights(container, text.slice(lastIndex));
}

function renderFormattedContent(text) {
	latestGeneratedContent = text || '';
	elem.replaceChildren();
	if (!latestGeneratedContent) return;

	renderMarkdownBlocks(elem, latestGeneratedContent);

	let textNodes = [];
	let walker = document.createTreeWalker(elem, NodeFilter.SHOW_TEXT);
	while (walker.nextNode()) {
		let node = walker.currentNode;
		if (!node.parentElement.closest('pre, code')) textNodes.push(node);
	}
	textNodes.forEach(node => {
		let fragment = document.createDocumentFragment();
		appendOutputHighlights(fragment, node.nodeValue);
		node.replaceWith(fragment);
	});
}

function formatDuration(milliseconds) {
	let seconds = Math.max(0, milliseconds / 1000);
	return seconds < 60 ? `${seconds.toFixed(1)} 秒` : `${Math.floor(seconds / 60)} 分 ${(seconds % 60).toFixed(0)} 秒`;
}

function getWaitDurations() {
	try {
		let values = JSON.parse(localStorage.getItem(waitHistoryKey) || '[]');
		return Array.isArray(values) ? values.filter(value => Number.isFinite(value) && value >= 0) : [];
	} catch (error) {
		return [];
	}
}

function recordWaitDuration(milliseconds) {
	let values = getWaitDurations();
	values.push(milliseconds);
	localStorage.setItem(waitHistoryKey, JSON.stringify(values.slice(-100)));
	renderWaitHistory();
}

function renderWaitHistory() {
	let values = getWaitDurations();
	let history = document.querySelector("#waitHistory");
	if (!values.length) {
		history.textContent = '';
		return;
	}
	let sorted = [...values].sort((a, b) => a - b);
	let percentileIndex = Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.75) - 1);
	let average = values.reduce((sum, value) => sum + value, 0) / values.length;
	history.textContent =
		`历史首个有效文本（${values.length} 次）：平均 ${formatDuration(average)}，最长 ${formatDuration(sorted[sorted.length - 1])}，75 分位 ${formatDuration(sorted[percentileIndex])}`;
}

function updateWaitTimer() {
	if (!requestStartedAt) return;
	document.querySelector("#waitTimer").textContent = `本次已等待 ${formatDuration(Date.now() - requestStartedAt)}`;
}

function startWaitTimer() {
	requestStartedAt = Date.now();
	updateWaitTimer();
	clearInterval(waitTimer);
	waitTimer = setInterval(updateWaitTimer, 100);
}

function stopWaitTimer(recordDuration) {
	let elapsed = requestStartedAt ? Date.now() - requestStartedAt : 0;
	if (requestStartedAt && recordDuration) {
		recordWaitDuration(elapsed);
	}
	clearInterval(waitTimer);
	waitTimer = null;
	if (requestStartedAt) {
		document.querySelector("#waitTimer").textContent = `本次已等待 ${formatDuration(elapsed)}`;
	}
	requestStartedAt = 0;
	renderWaitHistory();
}

renderWaitHistory();

function renderRequestStatus() {
	if (!latestProgress) return;
	let progress = latestProgress;
	let pricing = progress.pricing ? `（${progress.pricing.period}）` : '';
	let dots = statusAnimationTimer ? '.'.repeat(statusDots) : '';
	document.querySelector("#requestStatus").textContent =
		`${progress.status}${dots} 输入约 ${progress.inputTokens || 0} tokens，输出约 ${progress.outputTokens || 0} tokens，预估 ${Number(progress.estimatedCost || 0).toFixed(6)} 元 ${pricing}`;
}

function startStatusAnimation() {
	stopStatusAnimation();
	statusDots = 1;
	statusAnimationTimer = setInterval(() => {
		statusDots = statusDots === 3 ? 1 : statusDots + 1;
		renderRequestStatus();
	}, 500);
}

function stopStatusAnimation() {
	if (statusAnimationTimer) {
		clearInterval(statusAnimationTimer);
		statusAnimationTimer = null;
	}
}

function updateRequestStatus(progress) {
	latestProgress = progress;
	renderRequestStatus();
	document.querySelector("#okane").textContent = `预计花费 ${Number(progress.estimatedCost || 0).toFixed(6)} 元`;
}

const closeOutputButton = document.querySelector("#closeOutputButton");
if (closeOutputButton && outputDialog) {
	closeOutputButton.addEventListener('click', () => outputDialog.close());
}
if (outputStopButton) outputStopButton.addEventListener('click', () => submit());
if (viewOutputButton && outputDialog) {
	viewOutputButton.addEventListener('click', () => {
		if (!outputDialog.open) outputDialog.showModal();
	});
}

async function submit() {
	let button = document.querySelector("#submitButton");
	if (isSubmitting) {
		stopDeepSeekRequest();
		stopWaitTimer(false);
		stopStatusAnimation();
		submissionId++;
		isSubmitting = false;
		button.textContent = "提交";
		if (outputStopButton) outputStopButton.hidden = true;
		updateRequestStatus({ status: '已停止本次请求', inputTokens: latestProgress?.inputTokens || 0, outputTokens: latestProgress?.outputTokens || 0, estimatedCost: latestProgress?.estimatedCost || 0 });
		return;
	}

	let s = typeof window.getComposedPrompt === 'function'
		? window.getComposedPrompt()
		: document.querySelector("#user textarea").value;
	if (!s.trim()) {
		document.querySelector("#requestStatus").textContent = '请先添加提示词内容再提交。';
		return;
	}
	let model = document.querySelector("#modelInput").value;
	let thinkingMode = document.querySelector("#thinkingMode").value;
	const currentSubmissionId = ++submissionId;
	isSubmitting = true;
	button.textContent = "停止生成";
	if (outputDialog && outputDialog.open) outputDialog.close();
	if (viewOutputButton) viewOutputButton.hidden = true;
	if (outputStopButton) outputStopButton.hidden = true;
	renderFormattedContent('');
	startWaitTimer();
	startStatusAnimation();
	updateRequestStatus({ status: '已点击提交，正在请求...', inputTokens: 0, outputTokens: 0, estimatedCost: 0 });

	let firstTextReceivedAt = 0;
	let firstTextWaitDuration = null;
	let waitSampleRecorded = false;
	let outputDialogAutoOpened = false;
	let u = await chatWithDeepSeek(s, elem, {
		model: model,
		thinkingMode: thinkingMode,
		onContentUpdate: (text) => {
			if (currentSubmissionId === submissionId) {
				renderFormattedContent(text);
				if (text.trim()) {
					if (viewOutputButton) viewOutputButton.hidden = false;
					if (outputStopButton) outputStopButton.hidden = false;
					if (outputDialog && !outputDialog.open && !outputDialogAutoOpened) {
						outputDialog.showModal();
						outputDialogAutoOpened = true;
					}
				}
			}
		},
		onProgress: (progress) => {
			if (currentSubmissionId !== submissionId) return;
			if (!firstTextReceivedAt && progress.hasContent) {
				firstTextReceivedAt = Date.now();
				firstTextWaitDuration = Math.max(0, firstTextReceivedAt - requestStartedAt);
				stopWaitTimer(false);
			}
			if (firstTextWaitDuration !== null && progress.contentClassified && !waitSampleRecorded) {
				if (!progress.autoStopped) recordWaitDuration(firstTextWaitDuration);
				waitSampleRecorded = true;
			}
			updateRequestStatus(progress);
		}
	});
	if (currentSubmissionId !== submissionId) return;
	stopWaitTimer(false);
	stopStatusAnimation();
	renderRequestStatus();
	if (u.estimatedCost !== null && u.estimatedCost !== undefined) {
		document.querySelector("#okane").textContent = `预计花费 ${Number(u.estimatedCost).toFixed(6)} 元`;
	}
	if (u.cancelled) {
		document.querySelector("#requestStatus").textContent += '，已保留当前已生成内容';
	} else if (!u.success && u.error) {
		document.querySelector("#requestStatus").textContent = u.error;
	}
	if (outputStopButton) outputStopButton.hidden = true;
	button.textContent = "提交";
	isSubmitting = false;
}
let ilem = document.querySelector("#secret textarea")
let keys = document.querySelector("#secret input")

async function jia() {
	ilem.value = await encode(ilem.value, parseInt(keys.value))
}

async function jie() {
	ilem.value = await decode(ilem.value, parseInt(keys.value))
}