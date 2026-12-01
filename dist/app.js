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
const year = document.querySelector('#ano');
year.max = String(new Date().getFullYear() + 1);
form.addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(form);
  const model = String(data.get('modelo')).trim();
  if (!model) {
    document.querySelector('#modelo').setCustomValidity('Informe o modelo do veículo.');
    form.reportValidity();
    return;
  }
  const message = `Olá, Vision LEDs! Vim pelo site e gostaria de um orçamento.\n\nMeu carro: ${data.get('marca')} ${model}, ano ${data.get('ano')}.\nInteresse: ${data.get('interesse')}.\nAtendimento: ${data.get('atendimento')}.\n\nPodem confirmar a compatibilidade, o valor e as condições de garantia?`;
  document.querySelector('#quote-preview').textContent = message;
  document.querySelector('#quote-whatsapp').href = whatsappUrl(message);
  result.hidden = false;
});
form.addEventListener('input', () => {
  document.querySelector('#modelo').setCustomValidity('');
  result.hidden = true;
});
form.addEventListener('change', () => { result.hidden = true; });

document.querySelectorAll('.kit-select').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelector('#interesse').value = button.dataset.kit;
    result.hidden = true;
    document.querySelector('#orcamento').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    document.querySelector('#marca').focus({preventScroll:true});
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
