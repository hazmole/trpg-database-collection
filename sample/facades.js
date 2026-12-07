	function facadeParser(itemData) {
		const DOMArr = [];
		DOMArr.push(`<div class="description">${itemData.desc}</div>`);
		DOMArr.push(`<div class="content-title">${getFeatTitle()}</div>`);
		DOMArr.push(`<div class="content">${getFeatContent()}</div>`);
		DOMArr.push(`<div class="content-title">起始道具</div>`);
		itemData.items.forEach( item => {
			DOMArr.push(`<div class="content">${getItemDOM(item)}</div>`);
		});
		
		return `
			<div class="ListEntry Facade">
				<div class="TitleCell fixWidth">
					<div class="title"><div>${getName()}</div></div>
				</div>
				<div class="content-group">${ DOMArr.join('') }</div>
			</div>`;

		function getName(){
			var prefix = itemData.icon;
			return `<font class="PrefixIcon ${prefix==""? "IndentSpace": ""}">${prefix}</font>` + itemData.name;
		}
		function getFeatTitle() {
			if (itemData.feat.name) return `${itemData.feat.name}`;
			return "特徵";
		}
		function getFeatContent() {
			if (itemData.feat.effect) return itemData.feat.effect;
			return itemData.feat;
		}
		function getItemDOM(item) {
			if(item.effect) return `<b>${item.name}</b>：${item.effect}`;
			if(item.label)  return item.label;
			return `<b>${item.name}</b>`;
		}
	}