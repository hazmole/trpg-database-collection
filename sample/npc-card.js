	function npcParser(itemData) {
		const DOMArr = [];
		
		return `
			<div class="ListEntry NPC-Card">
				<div class="TitleCell">
					<div>${getName()}</div>
				</div>
				<div class="InfoCell">
					<entry><b>職業</b>：${itemData.occupation}</entry>
					<entry><b>種族</b>：${itemData.ancestry}</entry>
					<entry><b>年齡</b>：${itemData.ages}</entry>
					<entry><b>性別</b>：${itemData.gender}</entry>
				</div>
				<div class="BodyCell">
					<img class="portrait" src="${getImage()}">
					<div class="quote">${ itemData.quote }</div>
					<div class="description">${ itemData.desc.map( text => `<p>${text}</p>` ).join('') }</div>
				</div>
			</div>`;

		function getName(){
			return itemData.name;
		}
		function getImage(){
			return itemData.image;
		}
	}