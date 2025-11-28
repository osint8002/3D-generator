// Check if Poe API is available
        if (typeof window.Poe === 'undefined') {
            console.error('Poe Embed API not available');
        }

        // State
        let uploadedFile = null;
        let generatedDescription = '';
        let generatedImageUrl = '';

        // DOM Elements
        const uploadArea = document.getElementById('uploadArea');
        const fileInput = document.getElementById('fileInput');
        const previewContainer = document.getElementById('previewContainer');
        const previewImage = document.getElementById('previewImage');
        const generateBtn = document.getElementById('generateBtn');
        const resultPlaceholder = document.getElementById('resultPlaceholder');
        const loadingState = document.getElementById('loadingState');
        const resultContent = document.getElementById('resultContent');
        const descriptionText = document.getElementById('descriptionText');
        const generatedImage = document.getElementById('generatedImage');
        const downloadBtn = document.getElementById('downloadBtn');
        const newImageBtn = document.getElementById('newImageBtn');

        // Options
        const renderStyle = document.getElementById('renderStyle');
        const lighting = document.getElementById('lighting');
        const background = document.getElementById('background');
        const expression = document.getElementById('expression');

        // Upload Area Click
        uploadArea.addEventListener('click', () => {
            fileInput.click();
        });

        // Drag and Drop
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('dragover');
        });

        uploadArea.addEventListener('dragleave', () => {
            uploadArea.classList.remove('dragover');
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');

            const files = e.dataTransfer.files;
            if (files.length > 0) {
                handleFile(files[0]);
            }
        });

        // File Input Change
        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                handleFile(e.target.files[0]);
            }
        });

        // Handle File
        function handleFile(file) {
            if (!file.type.startsWith('image/')) {
                showNotification('Veuillez sélectionner une image valide', 'error');
                return;
            }

            // Validate file size (max 10MB)
            const maxSize = 10 * 1024 * 1024; // 10MB
            if (file.size > maxSize) {
                showNotification('L\'image est trop grande (max 10MB)', 'error');
                return;
            }

            // Validate file type
            const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
            if (!allowedTypes.includes(file.type)) {
                showNotification('Format non supporté. Utilisez JPG, PNG ou WEBP', 'error');
                return;
            }

            uploadedFile = file;

            const reader = new FileReader();
            reader.onload = (e) => {
                previewImage.src = e.target.result;
                previewContainer.classList.add('active');
            };
            reader.readAsDataURL(file);
        }

        // Generate Button Click
        generateBtn.addEventListener('click', async () => {
            if (!uploadedFile) {
                showNotification('Veuillez d\'abord uploader une image', 'error');
                return;
            }

            await generateChibi();
        });

        // Generate Chibi
        async function generateChibi() {
            // Show loading state
            resultPlaceholder.style.display = 'none';
            resultContent.classList.remove('active');
            loadingState.classList.add('active');
            generateBtn.disabled = true;

            try {
                // Step 1: Analyze image
                updateStep('step1', 'active');
                await sleep(500);

                // Get options
                const styleOption = renderStyle.value;
                const lightingOption = lighting.value;
                const backgroundOption = background.value;
                const expressionOption = expression.value;

                // Step 2: Generate description with image analysis
                updateStep('step2', 'active');

                const descriptionPrompt = `Analyze this image carefully and create a VERY detailed 3D anime chibi character description based on what you see. Transform the person/character in this image into a cute chibi version. Include:

- Physical appearance based on the image: hair color/style, eye color, facial features, skin tone
- Transform into chibi style: big head (1.5x body size), small body, large expressive eyes, small nose, rosy cheeks
- Clothing: describe what they're wearing but make it cuter and more stylized
- Pose and expression: ${expressionOption} and adorable
- Art style: ${styleOption} render with ${lightingOption} lighting and professional studio setup
- Background: ${backgroundOption} background with depth and detail
- Technical details: 3D rendered, ultra high quality, detailed textures, soft shadows, cinematic lighting

Provide ONLY the raw image generation prompt in English for GPT-Image-1, no explanations or conversation. Start directly with: "A 3D chibi anime character"`;

                // Register handler for description generation
                window.Poe.registerHandler('chibi-description-handler', (result) => {
                    const msg = result.responses[0];

                    if (msg.status === 'complete') {
                        generatedDescription = msg.content;
                        descriptionText.textContent = generatedDescription;
                        updateStep('step2', 'completed');
                    } else if (msg.status === 'error') {
                        throw new Error(msg.statusText || 'Erreur lors de la génération de la description');
                    }
                });

                try {
                    await window.Poe.sendUserMessage(`@Claude-Sonnet-4.5 ${descriptionPrompt}`, {
                        handler: 'chibi-description-handler',
                        stream: false,
                        openChat: false,
                        attachments: [uploadedFile]
                    });
                } catch (error) {
                    // If attachment fails, try without it
                    showNotification('Analyse de l\'image en cours (mode alternatif)...', 'info');

                    const genericPrompt = `Create a VERY detailed 3D anime chibi character description. Include:
- Physical appearance: cute chibi character with big expressive eyes (1.5x normal), small nose, rosy cheeks
- Hair: vibrant and stylized anime hair with highlights
- Outfit: fashionable cute clothing with accessories
- Pose: ${expressionOption} expression with dynamic pose
- Art style: ${styleOption} render with ${lightingOption} lighting
- Background: ${backgroundOption} background with depth
- Technical: big head (chibi proportions), small body, 3D rendered, ultra quality

Provide ONLY the image generation prompt. Start with: "A 3D chibi anime character"`;

                    await window.Poe.sendUserMessage(`@Claude-Sonnet-4.5 ${genericPrompt}`, {
                        handler: 'chibi-description-handler',
                        stream: false,
                        openChat: false
                    });
                }

                // Wait for description to be generated
                await waitForDescription();

                // Step 3: Generate image
                updateStep('step3', 'active');

                // Register handler for image generation
                window.Poe.registerHandler('chibi-image-handler', (result) => {
                    const msg = result.responses[0];

                    if (msg.status === 'complete') {
                        if (msg.attachments && msg.attachments.length > 0) {
                            generatedImageUrl = msg.attachments[0].url;
                            generatedImage.src = generatedImageUrl;
                            updateStep('step3', 'completed');

                            // Show result
                            loadingState.classList.remove('active');
                            resultContent.classList.add('active');
                            generateBtn.disabled = false;

                            showNotification('Chibi 3D généré avec succès ! ✨', 'success');
                        } else {
                            showNotification('Aucune image générée', 'error');
                            resetToInitial();
                        }
                    } else if (msg.status === 'error') {
                        showNotification('Erreur: ' + (msg.statusText || 'Échec de génération'), 'error');
                        resetToInitial();
                    }
                });

                // Generate the image
                await window.Poe.sendUserMessage(`@GPT-Image-1 ${generatedDescription} --aspect 1:1 --quality high`, {
                    handler: 'chibi-image-handler',
                    stream: false,
                    openChat: false
                });

            } catch (error) {
                showNotification('Erreur: ' + error.message, 'error');
                resetToInitial();
            }
        }

        // Wait for description
        function waitForDescription() {
            return new Promise((resolve) => {
                const checkInterval = setInterval(() => {
                    if (generatedDescription) {
                        clearInterval(checkInterval);
                        resolve();
                    }
                }, 500);

                // Timeout after 30 seconds
                setTimeout(() => {
                    clearInterval(checkInterval);
                    if (!generatedDescription) {
                        throw new Error('Timeout lors de la génération de la description');
                    }
                }, 30000);
            });
        }

        // Update Step
        function updateStep(stepId, status) {
            const step = document.getElementById(stepId);
            step.classList.remove('active', 'completed');
            if (status) {
                step.classList.add(status);
            }
        }

        // Reset to initial state
        function resetToInitial() {
            loadingState.classList.remove('active');
            resultPlaceholder.style.display = 'flex';
            generateBtn.disabled = false;
            updateStep('step1', '');
            updateStep('step2', '');
            updateStep('step3', '');
        }

        // Download Button
        downloadBtn.addEventListener('click', async () => {
            if (generatedImageUrl) {
                try {
                    const response = await fetch(generatedImageUrl);
                    const blob = await response.blob();
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `chibi-3d-${Date.now()}.png`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    window.URL.revokeObjectURL(url);
                    showNotification('Image téléchargée ! 🎉', 'success');
                } catch (error) {
                    showNotification('Erreur lors du téléchargement', 'error');
                }
            }
        });

        // New Image Button
        newImageBtn.addEventListener('click', () => {
            // Reset everything
            uploadedFile = null;
            generatedDescription = '';
            generatedImageUrl = '';
            previewContainer.classList.remove('active');
            resultContent.classList.remove('active');
            resultPlaceholder.style.display = 'flex';
            fileInput.value = '';
            updateStep('step1', '');
            updateStep('step2', '');
            updateStep('step3', '');
        });

        // Notification System
        function showNotification(message, type = 'info') {
            const notification = document.createElement('div');
            const bgColor = type === 'error' ? '#ff4444' : (type === 'success' ? 'var(--success-color)' : 'var(--main-color)');

            notification.style.cssText = `
                position: fixed;
                top: 10rem;
                right: 2rem;
                background: var(--second-bg-color);
                color: var(--white-color);
                padding: 1.5rem 2.5rem;
                border-radius: 0.8rem;
                border: 0.2rem solid ${bgColor};
                font-size: 1.6rem;
                z-index: 10000;
                animation: slideInRight 0.3s ease-out;
                box-shadow: 0 0.5rem 2rem rgba(255, 0, 191, 0.3);
                max-width: 40rem;
            `;
            notification.textContent = message;
            document.body.appendChild(notification);

            setTimeout(() => {
                notification.style.animation = 'slideOutRight 0.3s ease-out';
                setTimeout(() => notification.remove(), 300);
            }, 4000);
        }

        // Utility: Sleep
        function sleep(ms) {
            return new Promise(resolve => setTimeout(resolve, ms));
        }

        // Add animations
        const style = document.createElement('style');
        style.textContent = `
            @keyframes slideInRight {
                from {
                    opacity: 0;
                    transform: translateX(30rem);
                }
                to {
                    opacity: 1;
                    transform: translateX(0);
                }
            }
            @keyframes slideOutRight {
                from {
                    opacity: 1;
                    transform: translateX(0);
                }
                to {
                    opacity: 0;
                    transform: translateX(30rem);
                }
            }
        `;
        document.head.appendChild(style);