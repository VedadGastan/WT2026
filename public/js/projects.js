document.addEventListener('DOMContentLoaded', function() {
    loadProjects();
});

function loadProjects() {
    PoziviAjax.getScenarios(function(status, data) {
        if (status === 200) {
            const grid = document.getElementById('projectsGrid');
            grid.innerHTML = '';
            
            data.forEach(scenario => {
                const card = document.createElement('div');
                card.className = 'project-card';
                card.onclick = function() {
                    window.location.href = `writing.html?id=${scenario.id}`;
                };
                
                card.innerHTML = `
                    <h3 class="project-title">${scenario.title}</h3>
                    <p class="project-genre">Zanr</p>
                    <p class="project-status"><strong>Status:</strong> Neka verzija</p>
                    <p class="project-pages"><strong>Broj stranica:</strong> Neki</p>
                    <p class="project-edit"><strong>Vrijeme posljednje izmjene:</strong> neko</p>
                `;
                grid.appendChild(card);
            });

            const newCard = document.createElement('div');
            newCard.className = 'project-card new-project-card';
            newCard.innerHTML = `
                <div class="new-project-content">
                    <div class="new-project-icon">+</div>
                    <p class="new-project-title">Kreiraj novi scenarij</p>
                </div>
            `;
            
            newCard.addEventListener('click', function() {
                const title = prompt("Unesite naziv novog scenarija:");
                if (title) {
                    PoziviAjax.postScenario(title, function(status, data) {
                        if (status === 200) {
                            loadProjects();
                        } else {
                            alert("Greška pri kreiranju scenarija");
                        }
                    });
                }
            });
            
            grid.appendChild(newCard);
        }
    });
}