const { fetch } = require("undici");
const _ = require("lodash");

module.exports = async (attachments) => {
	const resultAttachments = [];

	for (let attachment of attachments) {
		attachment = _.clone(attachment);

		if (attachment.size < 100_000_000) {
			const formData = new FormData();
			const blobFile = await fetch(attachment.url).then((data) => data.blob());

			formData.append("file", blobFile, attachment.name);
			const { url } = await fetch("https://i.xaliks.dev/upload?nameIdLength=12", {
				method: "POST",
				headers: { Authorization: process.env.FileUploaderKey },
				body: formData,
			}).then((data) => data.json());

			attachment.proxyURL = attachment.url;
			attachment.url = url;
		}

		resultAttachments.push(attachment);
	}

	return resultAttachments;
};
