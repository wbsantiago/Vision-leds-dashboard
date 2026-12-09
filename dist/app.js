const WHATSAPP_NUMBER = '5543994364617';
const whatsappUrl = message => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

document.querySelectorAll('[data-whatsapp]').forEach(link => {
  link.href = whatsappUrl(link.dataset.whatsapp);
});

const menuToggle = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#nav');
function closeMenu() {
  menuToggle.setAttribute('aria-expanded', 'false');
  navigation.classList.remove('is-open');
}
menuToggle.addEventListener('click', () => {
  const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
  menuToggle.setAttribute('aria-expanded', String(!isOpen));
  navigation.classList.toggle('is-open', !isOpen);
});
navigation.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    menuToggle.focus();
  }
});

const form = document.querySelector('#quote-form');
const result = document.querySelector('#quote-result');
const vehicle = document.querySelector('#veiculo');
const vehicleError = document.querySelector('#veiculo-error');
form.addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(form);
  const car = String(data.get('veiculo') || '').trim();
  if (!car) {
    vehicleError.hidden = false;
    vehicle.setAttribute('aria-invalid', 'true');
    vehicle.focus();
    return;
  }
  const message = ["Olá, Vision LEDs! Vim pelo site e gostaria de um orçamento.", "", "Meu carro: " + car + ".", "Interesse: " + (data.get("interesse") || "Preciso de orientação") + ".", "Atendimento: " + (data.get("atendimento") || "Quero orientação sobre instalação ou envio") + ".", "", "Podem confirmar a compatibilidade, o valor e as condições de garantia?"].join("\n");
  const url = whatsappUrl(message);
  document.querySelector('#quote-whatsapp').href = url;
  result.hidden = false;
  window.open(url, '_blank', 'noopener,noreferrer');
});
form.addEventListener('input', () => {
  vehicle.removeAttribute('aria-invalid');
  vehicleError.hidden = true;
  result.hidden = true;
});
form.addEventListener('change', () => { result.hidden = true; });

document.querySelectorAll('.kit-select').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelector('#interesse').value = button.dataset.kit;
    document.querySelector('.quote-options').open = true;
    result.hidden = true;
    document.querySelector('#orcamento').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    vehicle.focus({preventScroll:true});
  });
});

const privacyDialog = document.querySelector('#privacy-dialog');
document.querySelector('#privacy-open').addEventListener('click', () => privacyDialog.showModal());
document.querySelector('#privacy-close').addEventListener('click', () => privacyDialog.close());
privacyDialog.addEventListener('click', event => {
  if (event.target !== privacyDialog) return;
  const bounds = privacyDialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) privacyDialog.close();
});

// Keep the contact shortcut clear of the form and the comparison controls.
const contact = document.querySelector('.floating-whatsapp');
const visibleSections = new Set();
const contactObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => entry.isIntersecting ? visibleSections.add(entry.target) : visibleSections.delete(entry.target));
  contact.hidden = visibleSections.size > 0;
}, {threshold:0});
contactObserver.observe(form);
contactObserver.observe(document.querySelector('#road-simulator'));
