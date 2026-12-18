
const API_URL = "http://localhost:8000";

// Show files stored in MongoDB
async function showFiles() {

    const fileList = document.getElementById("fileList");

    if (!fileList.hidden) {
        fileList.hidden = true;
        return;
    }

    fileList.hidden = false;
    fileList.innerHTML = "Loading files...";

    try {
        const response = await fetch(`${API_URL}/api/files`);

        if (!response.ok) {
            throw new Error("Unable to fetch files");
        }

        const files = await response.json();

        fileList.innerHTML = "<h3>Files in MongoDB</h3>";

        if (files.length === 0) {
            fileList.innerText = "No files found in MongoDB";
            return;
        }

        files.forEach((file, index) => {

            const row = document.createElement("div");
            row.className = "file-row";

            const details = document.createElement("div");

            const name = document.createElement("p");
            name.textContent = file.filename;

            const date = document.createElement("small");
            date.textContent = file.uploadDate
                ? new Date(file.uploadDate).toLocaleString()
                : "";

            details.appendChild(name);
            details.appendChild(date);

            const button = document.createElement("button");
            button.textContent = "Download";

            button.onclick = () => {
                downloadFile(file._id);
            };

            row.appendChild(details);
            row.appendChild(button);

            fileList.appendChild(row);
        });

    } catch (error) {
        console.error(error);
        fileList.innerText = "Error loading files: " + error.message;
    }
}


// Open File Explorer
function openFilePicker() {
    document.getElementById("fileInput").click();
}


// Upload selected file to MongoDB
async function uploadFile() {

    const fileInput = document.getElementById("fileInput");
    const message = document.getElementById("message");

    const file = fileInput.files[0];

    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    try {
        message.innerText = "Uploading file...";

        const response = await fetch(
            `${API_URL}/api/files/upload`,
            {
                method: "POST",
                body: formData
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || result.message);
        }

        message.innerText = "File uploaded successfully!";

        fileInput.value = "";

        // Refresh list only if it is currently visible
        if (!document.getElementById("fileList").hidden) {
            showFiles();
            showFiles();
        }

    } catch (error) {
        message.innerText = "Upload failed: " + error.message;
        console.error(error);
    }
}


// Download selected file from MongoDB
function downloadFile(fileId) {

    window.location.href =
        `${API_URL}/api/files/${fileId}/download`;
}
